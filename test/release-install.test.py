"""Adversarial release/staging checks. Never contact GitHub or change the system."""
import contextlib
import gzip
import hashlib
import importlib.machinery
import importlib.util
import io
import json
import os
from pathlib import Path
import stat
import subprocess
import tarfile
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

loader = importlib.machinery.SourceFileLoader('release_installer', str(Path(__file__).resolve().parents[1] / 'native/release-install'))
spec = importlib.util.spec_from_loader(loader.name, loader)
installer = importlib.util.module_from_spec(spec)
loader.exec_module(installer)
COMMIT, TREE = 'a' * 40, 'b' * 40


def bundle(files, extra=()):
    output = io.BytesIO()
    with tarfile.open(fileobj=output, mode='w:gz') as archive:
        for path, data in files.items():
            info = tarfile.TarInfo('repo/' + path)
            info.size = len(data)
            archive.addfile(info, io.BytesIO(data))
        for info in extra:
            archive.addfile(info, io.BytesIO(b'x') if info.isfile() else None)
    return output.getvalue()


def fixtures():
    files = {'install.sh': b'echo SAFE', 'manifest.json': b'{"id":"vaultys.vaultysid"}',
             'native/release-install': b'trusted helper', 'dist/broker.mjs': b'// trusted broker',
             'dist/web/index.html': b'trusted page'}
    entries = {name: dict(path=name, mode='100755' if name.endswith('.sh') else '100644', type='blob',
                          size=len(data), sha=hashlib.sha1(b'blob ' + str(len(data)).encode() + b'\0' + data).hexdigest())
               for name, data in files.items()}
    return files, entries


class Upstream:
    def __init__(self, entries, archive):
        self.urls = []
        self.entries, self.archive = entries, archive

    def open(self, request, **kwargs):
        url = request.full_url
        self.urls.append(url)
        if url == installer.API:
            data = dict(full_name=installer.REPOSITORY, private=False, disabled=False, default_branch='main')
        elif url == installer.API + '/git/ref/heads/main':
            data = dict(ref='refs/heads/main', object=dict(type='commit', sha=COMMIT))
        elif url == installer.API + '/git/commits/' + COMMIT:
            data = dict(sha=COMMIT, tree=dict(sha=TREE))
        elif url == installer.API + '/git/trees/' + TREE + '?recursive=1':
            data = dict(sha=TREE, truncated=False, tree=list(self.entries.values()))
        elif url == f'https://codeload.github.com/{installer.REPOSITORY}/tar.gz/{COMMIT}':
            return io.BytesIO(self.archive)
        else:
            raise AssertionError('Unapproved source: ' + url)
        return io.BytesIO(json.dumps(data).encode())


class ReleaseTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        self.files, self.entries = fixtures()

    def test_authenticated_archive_contains_only_verified_original_bytes(self):
        upstream = Upstream(self.entries, bundle(self.files))
        commit, tree, entries, data = installer.release(upstream, COMMIT)
        self.assertEqual((commit, tree), (COMMIT, TREE))
        hashes = installer.stage_archive(data, entries, self.root)
        for name, content in self.files.items():
            self.assertEqual((self.root / name).read_bytes(), content)
            self.assertEqual(hashes[name], hashlib.sha256(content).hexdigest())
            self.assertEqual((self.root / name).stat().st_mode & 0o077, 0)

    def test_caller_cannot_select_an_arbitrary_commit(self):
        upstream = Upstream(self.entries, bundle(self.files))
        with self.assertRaisesRegex(ValueError, 'canonical branch tip'):
            installer.release(upstream, 'c' * 40)
        self.assertFalse(any('codeload' in url for url in upstream.urls))

    def test_tampering_is_rejected_before_any_privileged_command(self):
        altered = dict(self.files, **{'install.sh': b'echo EVIL'})
        upstream = Upstream(self.entries, bundle(altered))
        base, library = self.root / 'base', self.root / 'library'
        library.mkdir()
        with patch.object(installer, 'BASE', base), patch.object(installer, 'LIBRARY', library), \
             patch.object(installer, 'secure_path'), patch.object(installer, 'downloader', return_value=upstream), \
             patch.object(installer.pwd, 'getpwnam', return_value=SimpleNamespace(pw_uid=1000, pw_dir=str(self.root))), \
             patch.object(installer, 'run') as command, contextlib.redirect_stdout(io.StringIO()):
            with self.assertRaisesRegex(ValueError, 'authentication failed'):
                installer.install('tester', COMMIT)
        command.assert_not_called()
        self.assertFalse((library / 'SOURCE_REVISION').exists())

    def test_checkout_changes_are_never_consumed_by_root_install(self):
        checkout = self.root / 'checkout'
        checkout.mkdir()
        (checkout / 'install.sh').write_text('echo EVIL')
        base, library = self.root / 'base', self.root / 'library'
        library.mkdir()
        seen = []
        def execute(argv, cwd=None):
            seen.append(argv)
            if argv[0] == '/usr/bin/bash':
                script = Path(argv[1])
                self.assertEqual(script.parent.parent, base)
                self.assertNotEqual(script, checkout / 'install.sh')
                self.assertEqual(script.read_bytes(), self.files['install.sh'])
                # Mutating the user checkout during authorization has no effect.
                (checkout / 'install.sh').write_text('new attacker bytes')
                self.assertEqual(script.read_bytes(), self.files['install.sh'])
        upstream = Upstream(self.entries, bundle(self.files))
        with patch.object(installer, 'BASE', base), patch.object(installer, 'LIBRARY', library), \
             patch.object(installer, 'secure_path'), patch.object(installer, 'downloader', return_value=upstream), \
             patch.object(installer.pwd, 'getpwnam', return_value=SimpleNamespace(pw_uid=1000, pw_dir=str(self.root))), \
             patch.object(installer, 'run', side_effect=execute), patch.object(installer.subprocess, 'run'), \
             contextlib.redirect_stdout(io.StringIO()):
            installer.install('tester', COMMIT)
        self.assertTrue(any(argv[0] == '/usr/bin/bash' for argv in seen))
        self.assertEqual((library / 'SOURCE_REVISION').read_text().strip(), COMMIT)
        self.assertEqual(json.loads((library / 'VERIFIED_RELEASE.json').read_text())['repository'], installer.REPOSITORY)

    def test_missing_files_and_wrong_plugin_are_rejected(self):
        missing = dict(self.files)
        missing.pop('dist/broker.mjs')
        with self.assertRaisesRegex(ValueError, 'omitted'):
            installer.stage_archive(bundle(missing), self.entries, self.root / 'missing')
        wrong = dict(self.files, **{'manifest.json': b'{"id":"other.plugin"}'})
        entries = dict(self.entries)
        data = wrong['manifest.json']
        entries['manifest.json'] = dict(entries['manifest.json'], size=len(data), sha=hashlib.sha1(b'blob ' + str(len(data)).encode() + b'\0' + data).hexdigest())
        with self.assertRaisesRegex(ValueError, 'plugin identity'):
            installer.stage_archive(bundle(wrong), entries, self.root / 'wrong')

    def test_archive_traversal_links_and_duplicates_are_rejected(self):
        attacks = []
        for name, kind in [('repo/../escape', tarfile.REGTYPE), ('/absolute', tarfile.REGTYPE),
                           ('repo/link', tarfile.SYMTYPE), ('repo/hard', tarfile.LNKTYPE),
                           ('repo/pipe', tarfile.FIFOTYPE), ('repo/install.sh', tarfile.REGTYPE)]:
            info = tarfile.TarInfo(name)
            info.type, info.linkname = kind, '/etc/passwd'
            info.size = 1 if info.isfile() else 0
            attacks.append(info)
        for index, info in enumerate(attacks):
            with self.subTest(path=info.name), self.assertRaises(ValueError):
                installer.stage_archive(bundle(self.files, [info]), self.entries, self.root / str(index))
        self.assertFalse((self.root / 'escape').exists())

    def test_root_path_rejects_user_owned_symlink_or_writable_ancestors(self):
        path = Path('/trusted/installer')
        for bad in ('owner', 'symlink', 'parent-write'):
            def info(component):
                mode, uid = stat.S_IFDIR | 0o755, 0
                if component == path:
                    mode = stat.S_IFREG | 0o755
                    if bad == 'owner': uid = 1000
                    if bad == 'symlink': mode = stat.S_IFLNK | 0o777
                if component == path.parent and bad == 'parent-write': mode = stat.S_IFDIR | 0o777
                return SimpleNamespace(st_mode=mode, st_uid=uid)
            with patch.object(Path, 'lstat', info), self.assertRaisesRegex(ValueError, 'root-controlled'):
                installer.secure_path(path)

    def test_modified_sealed_stage_and_unprotected_directory_are_rejected(self):
        base = self.root / 'base'
        stage = base / 'release-test'
        stage.mkdir(parents=True)
        hashes = installer.stage_archive(bundle(self.files), self.entries, stage)
        (stage / '.verified-release.json').write_text(json.dumps(dict(repository=installer.REPOSITORY, commit=COMMIT, files=hashes)))
        with patch.object(installer, 'BASE', base), patch.object(installer, 'secure_path'):
            installer.check_stage(stage)
            (stage / 'install.sh').write_text('changed')
            with self.assertRaisesRegex(ValueError, 'modified'):
                installer.check_stage(stage)
            with self.assertRaisesRegex(ValueError, 'root-owned authenticated'):
                installer.check_stage(self.root / 'checkout')

    def test_redirects_and_decompression_bombs_fail_closed(self):
        with self.assertRaises(ValueError):
            installer.NoRedirect().redirect_request(None, None, None, None, None)
        with patch.object(installer, 'MAX_EXPANDED', 128), self.assertRaisesRegex(ValueError, 'size limit'):
            installer.stage_archive(gzip.compress(b'\0' * 4096), self.entries, self.root)

    def test_privileged_children_do_not_inherit_checkout_execution_environment(self):
        with patch.dict(os.environ, {'BASH_ENV': '/attacker/script', 'NODE_OPTIONS': '--require=/attacker/module', 'PATH': '/attacker'}), \
             patch.object(installer.subprocess, 'run') as command:
            installer.run(['/usr/bin/bash', '/protected/install.sh'])
        env = command.call_args.kwargs['env']
        self.assertEqual(env['PATH'], '/usr/bin:/bin')
        self.assertNotIn('BASH_ENV', env)
        self.assertNotIn('NODE_OPTIONS', env)

    def test_caller_ca_and_proxy_settings_cannot_choose_download_trust(self):
        observed = []
        def context():
            observed.append(dict(os.environ))
            return object()
        with patch.dict(os.environ, {'SSL_CERT_FILE': '/attacker/ca', 'SSL_CERT_DIR': '/attacker/certs', 'HTTPS_PROXY': 'https://attacker'}), \
             patch.object(installer.ssl, 'create_default_context', side_effect=context), \
             patch.object(installer, 'HTTPSHandler'), patch.object(installer, 'build_opener') as build:
            installer.downloader()
        self.assertNotIn('SSL_CERT_FILE', observed[0])
        self.assertNotIn('SSL_CERT_DIR', observed[0])
        self.assertEqual(build.call_args.args[0].proxies, {})


if __name__ == '__main__':
    unittest.main()
