import contextlib
import importlib.machinery
import importlib.util
import io
import json
import os
from pathlib import Path
import stat
import subprocess
import tempfile
import unittest
from unittest.mock import patch

loader = importlib.machinery.SourceFileLoader('diagnostics', str(Path(__file__).resolve().parents[1] / 'native/diagnostics'))
spec = importlib.util.spec_from_loader(loader.name, loader)
diagnostics = importlib.util.module_from_spec(spec)
loader.exec_module(diagnostics)


class DiagnosticsTests(unittest.TestCase):
    def test_shareable_output_filters_credentials_and_terminal_controls(self):
        secret = 'a' * 64
        sample = ('\x1b[2Jhost-demo app: /home/alice/browser failed at 192.168.1.25 AA:BB:CC:DD:EE:FF\n'
                  'Bearer abc123\n{"password":"two words", "key":"shortkey"}\n'
                  f'did:vaultys:{"b" * 40} V1234567890123456 {secret}\n'
                  'vaultys://ble/sensitive-invitation data:image/png;base64,verysecret\n'
                  'https://example.test/peer?token=short-secret\n'
                  '-----BEGIN PRIVATE KEY-----\nprivate material\n-----END PRIVATE KEY-----')
        result = diagnostics.redact(sample, ('host-demo', 'alice'))
        for value in ('\x1b', 'alice', 'host-demo', '192.168.1.25', 'AA:BB:CC:DD:EE:FF',
                      'abc123', 'two words', 'shortkey', 'did:vaultys:', 'V1234567890123456',
                      secret, 'sensitive-invitation', 'verysecret', 'short-secret', 'private material'):
            self.assertNotIn(value, result)
        self.assertIn('browser failed', result)
        useful = '=== PAM omarchy-lock-password ===\nNo Vaultys adapter\nBluetooth connected'
        self.assertEqual(diagnostics.redact(useful), useful)
        self.assertNotIn('private-pass', diagnostics.redact('https://user:private-pass@example.test'))

    def test_policy_summary_does_not_dump_identity_or_extra_fields(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'account.json'
            path.write_text(json.dumps({'username': 'tester', 'approvalThreshold': 2,
                                        'allowedIds': [{'did': 'secret-did', 'label': 'private label'}] * 3,
                                        'privateKey': 'should-never-be-read-into-report'}))
            summary, username = diagnostics.account_summary(path)
            self.assertEqual(username, 'tester')
            self.assertEqual(summary, 'Allowed identities: 3\nRequired approvals: 2\n')
            path.write_text('[]')
            self.assertIn('unavailable', diagnostics.account_summary(path)[0])
            path.unlink()
            self.assertIn('unavailable', diagnostics.account_summary(path)[0])

    def test_export_is_private_and_contains_only_supplied_filtered_report(self):
        with tempfile.TemporaryDirectory() as directory, patch.dict(os.environ, {'SUDO_USER': ''}):
            filename = diagnostics.export_report('filtered report', directory)
            self.assertEqual(Path(filename).read_text(), 'filtered report')
            self.assertEqual(stat.S_IMODE(Path(filename).stat().st_mode), 0o600)

    def test_unavailable_commands_and_timeouts_keep_collection_running(self):
        for failure in (FileNotFoundError(), subprocess.TimeoutExpired(['missing'], 20)):
            with patch.object(diagnostics.subprocess, 'run', side_effect=failure):
                self.assertIn('Unavailable: missing', diagnostics.run(['missing']))

    def test_export_collects_both_boots_and_redacts_before_writing(self):
        commands = []
        def fake_run(command):
            commands.append(command)
            return 'Bearer secret-broker-token\n'
        with patch.object(diagnostics.sys, 'argv', ['diagnostics', 'export']), \
             patch.object(diagnostics, 'account_summary', return_value=('policy', 'tester')), \
             patch.object(diagnostics, 'status', return_value='status\n'), \
             patch.object(diagnostics, 'run', side_effect=fake_run), \
             patch.object(diagnostics, 'desktop_journal', return_value='desktop\n'), \
             patch.object(diagnostics, 'export_report', return_value='/var/tmp/report.txt') as exported, \
             contextlib.redirect_stdout(io.StringIO()) as output:
            diagnostics.main()
        self.assertNotIn('secret-broker-token', exported.call_args.args[0])
        self.assertIn('Current boot', exported.call_args.args[0])
        self.assertIn('Previous boot', exported.call_args.args[0])
        self.assertIn('/var/tmp/report.txt', output.getvalue())
        self.assertTrue(any('-1' in command for command in commands))
        self.assertTrue(all('-n' in command for command in commands))


if __name__ == '__main__':
    unittest.main()
