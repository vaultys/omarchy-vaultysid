import importlib.machinery
import importlib.util
import io
import json
import os
from pathlib import Path
import runpy
import sys
import tempfile
import threading
import time
import unittest
from unittest.mock import patch

REPO = Path(__file__).resolve().parents[1]
loader = importlib.machinery.SourceFileLoader('gui', str(REPO / 'native/gui'))
spec = importlib.util.spec_from_loader(loader.name, loader)
gui = importlib.util.module_from_spec(spec)
loader.exec_module(gui)


class GuiTests(unittest.TestCase):
    def test_state_exposes_only_public_policy(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'account.json'
            path.write_text(json.dumps({'username': 'tester', 'allowedIds': [{'did': 'did:example', 'label': 'Phone', 'key': 'private'}],
                                        'approvalThreshold': 1, 'secret': 'private-secret', 'peerHost': 'private-host'}))
            with patch.object(gui, 'ACCOUNT', path), patch.object(gui, 'LIBRARY', Path(directory)):
                value = gui.state()
            self.assertEqual(value['allowedIds'], [{'did': 'did:example', 'label': 'Phone'}])
            self.assertNotIn('private', json.dumps(value))
            self.assertFalse(value['installed'])

    def test_fixed_actions_and_arguments_reject_arbitrary_commands(self):
        for action, args in [('prepare', ['root']), ('diagnostics', ['live']), ('enroll', ['phone', 'shell']),
                             ('stop', ['extra']), ('enable-native', ['unknown']), ('threshold', ['1\n2'])]:
            with self.assertRaises(ValueError):
                gui.command(action, args)
        label = 'Phone; $(echo bad)'
        self.assertEqual(gui.command('add-id', ['did', label])[-2:], ['did', label])
        self.assertEqual(gui.command('enroll', ['Phone', 'ble'])[1:], ['enroll-gui', 'Phone', 'ble'])

    def test_changes_require_root(self):
        with patch.object(gui.os, 'geteuid', return_value=1000), patch.object(gui.subprocess, 'Popen') as popen:
            with self.assertRaises(ValueError):
                gui.execute('threshold', ['1'])
            popen.assert_not_called()

    def test_success_and_failure_are_structured_results(self):
        for exit_code in (0, 3):
            events = []
            command = [sys.executable, '-c', f'print("result output"); raise SystemExit({exit_code})']
            with patch.object(gui, 'command', return_value=command), patch.object(gui.os, 'geteuid', return_value=0), \
                 patch.object(gui, 'emit', side_effect=lambda **event: events.append(event)):
                gui.execute('threshold', ['1'])
            self.assertEqual(events[-1]['ok'], exit_code == 0)
            self.assertIn('result output', events[-1]['output'])

    def test_cancel_stops_enrollment_and_runs_cleanup(self):
        with tempfile.TemporaryDirectory() as directory:
            ready, cleaned = Path(directory) / 'ready', Path(directory) / 'cleaned'
            script = Path(directory) / 'enroll.py'
            script.write_text('import signal, sys, time\nfrom pathlib import Path\n'
                              f'def stop(*args):\n Path({str(cleaned)!r}).touch()\n sys.exit(0)\n'
                              'signal.signal(signal.SIGTERM, stop)\n'
                              f'Path({str(ready)!r}).touch()\n'
                              'print(\'{"event":"enrollment","frame":"demo","message":"Scan","key":"hidden"}\', flush=True)\n'
                              'while True: time.sleep(0.01)\n')
            read_fd, write_fd = os.pipe()
            events = []
            def cancel():
                deadline = time.monotonic() + 5
                while not ready.exists() and time.monotonic() < deadline:
                    time.sleep(0.01)
                os.write(write_fd, b'cancel\n')
            thread = threading.Thread(target=cancel)
            try:
                with os.fdopen(read_fd) as reader, patch.object(gui.sys, 'stdin', reader), \
                     patch.object(gui, 'command', return_value=[sys.executable, str(script)]), \
                     patch.object(gui.os, 'geteuid', return_value=0), \
                     patch.object(gui, 'emit', side_effect=lambda **event: events.append(event)):
                    thread.start()
                    gui.execute('enroll', ['phone', 'peerjs'])
                thread.join(timeout=5)
            finally:
                os.close(write_fd)
            self.assertTrue(cleaned.exists())
            self.assertFalse(events[-1]['ok'])
            self.assertIn('cancelled', events[-1]['output'])
            self.assertNotIn('key', events[0])

    def test_graphical_enrollment_separates_qr_progress_from_verified_did(self):
        did = 'did:vaultys:' + 'a' * 40
        opener = type('Opener', (), {'open': lambda self, *a, **k: io.StringIO(json.dumps(
            {'state': 'approved', 'did': did, 'frame': 'data:image/png;base64,demo'}))})()
        progress, stdout = io.StringIO(), io.StringIO()
        with patch.object(sys, 'argv', ['enroll-terminal', 'peerjs', '--json']), \
             patch('pathlib.Path.read_text', return_value='{"enroll":"secret-key"}'), \
             patch('urllib.request.build_opener', return_value=opener), \
             patch('os.fdopen', return_value=progress), patch.object(sys, 'stdout', stdout), \
             patch.object(sys, 'stderr', io.StringIO()):
            runpy.run_path(str(REPO / 'native/enroll-terminal'))
        self.assertEqual(stdout.getvalue().strip(), did)
        self.assertEqual(json.loads(progress.getvalue())['event'], 'enrollment')
        self.assertNotIn('secret-key', progress.getvalue())


if __name__ == '__main__':
    unittest.main()
