import contextlib
import fcntl
import importlib.machinery
import importlib.util
import io
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time
import unittest
from unittest.mock import patch

loader = importlib.machinery.SourceFileLoader('updater', str(Path(__file__).resolve().parents[1] / 'native/updater'))
spec = importlib.util.spec_from_loader(loader.name, loader)
updater = importlib.util.module_from_spec(spec)
loader.exec_module(updater)


def git(*args):
    return subprocess.check_output(['git', *map(str, args)], stderr=subprocess.STDOUT, text=True).strip()


class UpdaterTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.directory = Path(self.temp.name)
        self.state = self.directory / 'state'
        self.state.mkdir()
        self.user = patch.object(updater.os, 'geteuid', return_value=1000)
        self.user.start()
        self.addCleanup(self.user.stop)

    def repository(self):
        remote, source, checkout = [self.directory / name for name in ('remote.git', 'source', 'checkout')]
        git('init', '--bare', '--initial-branch=main', remote)
        git('clone', remote, source)
        self.configure(source)
        (source / 'version.txt').write_text('old')
        git('-C', source, 'add', '.')
        git('-C', source, 'commit', '-m', 'Initial')
        git('-C', source, 'push', 'origin', 'main')
        git('clone', remote, checkout)
        self.configure(checkout)
        before = git('-C', checkout, 'rev-parse', 'HEAD')
        (source / 'version.txt').write_text('new')
        git('-C', source, 'commit', '-am', 'Update')
        git('-C', source, 'push', 'origin', 'main')
        return checkout, before, git('-C', source, 'rev-parse', 'HEAD')

    def configure(self, path):
        git('-C', path, 'config', 'user.email', 'test@example.invalid')
        git('-C', path, 'config', 'user.name', 'Update Test')
        git('-C', path, 'config', 'commit.gpgsign', 'false')

    def test_manual_checkout_fetches_remote_before_installation(self):
        checkout, before, after = self.repository()
        with patch.object(updater.shutil, 'which', return_value=None), contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(updater.update_repository(checkout), (before, after))
        self.assertEqual((checkout / 'version.txt').read_text(), 'new')

    def test_dirty_checkout_preserves_local_work(self):
        checkout, before, _ = self.repository()
        (checkout / 'version.txt').write_text('local work')
        with patch.object(updater.shutil, 'which', return_value=None), contextlib.redirect_stdout(io.StringIO()):
            with self.assertRaisesRegex(ValueError, 'local changes'):
                updater.update_repository(checkout)
        self.assertEqual(git('-C', checkout, 'rev-parse', 'HEAD'), before)
        self.assertEqual((checkout / 'version.txt').read_text(), 'local work')

    def test_divergence_is_not_reset_or_overwritten(self):
        checkout, _, _ = self.repository()
        (checkout / 'mine.txt').write_text('my commit')
        git('-C', checkout, 'add', '.')
        git('-C', checkout, 'commit', '-m', 'Local commit')
        before = git('-C', checkout, 'rev-parse', 'HEAD')
        with patch.object(updater.shutil, 'which', return_value=None), contextlib.redirect_stdout(io.StringIO()):
            with self.assertRaises(ValueError):
                updater.update_repository(checkout)
        self.assertEqual(git('-C', checkout, 'rev-parse', 'HEAD'), before)
        self.assertEqual((checkout / 'mine.txt').read_text(), 'my commit')

    def test_managed_plugin_uses_omarchy_updater(self):
        checkout = self.directory / '.config/omarchy/plugins/vaultys.vaultysid'
        calls = []
        def command(argv, **kwargs):
            calls.append(argv)
            return '' if 'status' in argv else 'a' * 40
        with patch.object(updater.Path, 'home', return_value=self.directory), \
             patch.object(updater.shutil, 'which', return_value='/usr/bin/omarchy'), \
             patch.object(updater, 'command', side_effect=command):
            updater.update_repository(checkout)
        self.assertIn(['omarchy', 'plugin', 'update', 'vaultys.vaultysid', '--yes'], calls)

    def test_worker_installs_only_after_fetch_success_and_records_revision(self):
        with tempfile.TemporaryFile() as lock, patch.object(updater, 'update_repository', return_value=('a' * 40, 'b' * 40)), \
             patch.object(updater, 'command') as command:
            self.assertEqual(updater.worker(self.directory, self.state, os.dup(lock.fileno())), 0)
        self.assertEqual(command.call_args.args[0][-2:], ['--revision', 'b' * 40])
        self.assertEqual(command.call_args.args[0][:2], ['pkexec', '/usr/local/lib/vaultys-omarchy/release-install'])
        self.assertNotIn(str(self.directory), list(map(str, command.call_args.args[0])))
        self.assertEqual(updater.status(self.state)['state'], 'done')
        self.assertEqual(updater.status(self.state)['commit'], 'b' * 40)
        with tempfile.TemporaryFile() as lock, patch.object(updater, 'update_repository', side_effect=ValueError('fetch failed')), \
             patch.object(updater, 'command') as command, contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(updater.worker(self.directory, self.state, os.dup(lock.fileno())), 1)
        command.assert_not_called()
        self.assertEqual(updater.status(self.state)['state'], 'failed')

    def test_job_status_survives_popup_reload_and_detects_crash(self):
        updater.save(self.state, state='running', stage='Fetching')
        with (self.state / 'lock').open('a+') as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            self.assertEqual(updater.status(self.state)['state'], 'running')
        self.assertEqual(updater.status(self.state)['state'], 'failed')

    def test_remove_restores_authentication_before_deleting_plugin(self):
        repository = self.directory / '.config/omarchy/plugins/vaultys.vaultysid'
        with tempfile.TemporaryFile() as lock, patch.object(updater.Path, 'home', return_value=self.directory), \
             patch.object(updater, 'command') as command:
            self.assertEqual(updater.worker(repository, self.state, os.dup(lock.fileno()), 'remove'), 0)
        calls = [call.args[0] for call in command.call_args_list]
        self.assertEqual(calls[0][-1], 'stop')
        self.assertEqual(calls[1], ['omarchy', 'plugin', 'remove', 'vaultys.vaultysid', '--yes'])

    def test_cleanup_failure_prevents_plugin_deletion(self):
        repository = self.directory / '.config/omarchy/plugins/vaultys.vaultysid'
        with tempfile.TemporaryFile() as lock, patch.object(updater.Path, 'home', return_value=self.directory), \
             patch.object(updater, 'command', side_effect=ValueError('cleanup failed')) as command, \
             contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(updater.worker(repository, self.state, os.dup(lock.fileno()), 'remove'), 1)
        self.assertEqual(command.call_count, 1)
        self.assertEqual(updater.status(self.state)['state'], 'failed')

    def test_launch_is_detached_with_persistent_output_and_single_job_lock(self):
        with patch.object(updater.subprocess, 'Popen') as popen:
            updater.start(self.directory, self.state)
        self.assertTrue(popen.call_args.kwargs['start_new_session'])
        self.assertTrue(popen.call_args.kwargs['pass_fds'])
        self.assertNotEqual(popen.call_args.kwargs['stdout'], subprocess.PIPE)
        with (self.state / 'lock').open('a+') as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            with self.assertRaisesRegex(ValueError, 'already running'):
                updater.start(self.directory, self.state)

    @unittest.skipIf(os.geteuid() == 0, 'Detached job must run as a desktop user')
    def test_detached_worker_completes_after_launcher_exits(self):
        # Use harmless executable stand-ins to exercise the actual process/fd
        # lifecycle without fetching a real repo or requesting root access.
        tools = self.directory / 'bin'
        tools.mkdir()
        for name, body in {
            'git': 'case "$3" in rev-parse) printf "%s\\n" ' + 'a' * 40 + ';; esac\n',
            'omarchy': 'exit 0\n',
            'pkexec': 'sleep 0.2\nprintf "installed\\n"\n',
        }.items():
            path = tools / name
            path.write_text('#!/bin/sh\n' + body)
            path.chmod(0o755)
        env = {**os.environ, 'PATH': str(tools) + ':/usr/bin:/bin',
               'XDG_STATE_HOME': str(self.directory / 'persistent')}
        launched = subprocess.run([sys.executable, '-I', loader.path, 'start', str(self.directory)],
                                  capture_output=True, text=True, env=env, timeout=5)
        self.assertEqual(launched.returncode, 0, launched.stderr)
        state_path = self.directory / 'persistent/vaultys-omarchy/update'
        deadline = time.monotonic() + 5
        while time.monotonic() < deadline:
            result = updater.status(state_path)
            if result['state'] != 'running':
                break
            time.sleep(0.02)
        self.assertEqual(result['state'], 'done', result)
        self.assertIn('installed', result['output'])


if __name__ == '__main__':
    unittest.main()
