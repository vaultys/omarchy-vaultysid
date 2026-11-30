import json
from pathlib import Path
import runpy
import tempfile
import unittest

manager = runpy.run_path(str(Path(__file__).resolve().parents[1] / 'native/account-config'))
change, normalize = manager['change'], manager['normalize']
A, B = 'did:vaultys:' + 'a' * 40, 'did:vaultys:' + 'b' * 40


class AccountPolicyTests(unittest.TestCase):
    def test_legacy_migration_preserves_account_and_peer_host(self):
        data = normalize({'username': 'tester', 'expectedDid': A, 'peerHost': 'peer.example'})
        self.assertEqual(data['allowedIds'][0]['did'], A)
        self.assertEqual(data['approvalThreshold'], 1)
        self.assertEqual(data['peerHost'], 'peer.example')
        self.assertNotIn('expectedDid', data)

    def test_add_rename_threshold_and_remove(self):
        data = change({'username': 'tester'}, 'add', [A, 'Phone'])
        data = change(data, 'add', [B, 'Backup'])
        data = change(data, 'threshold', ['2'])
        data = change(data, 'rename', [B, 'Second signer'])
        self.assertEqual(data['allowedIds'][1]['label'], 'Second signer')
        with self.assertRaises(ValueError):
            change(data, 'remove', [B])
        data = change(data, 'threshold', ['1'])
        data = change(data, 'remove', [B])
        self.assertEqual([e['did'] for e in data['allowedIds']], [A])
        with self.assertRaises(ValueError):
            change(data, 'remove', [A])

    def test_rejects_duplicate_invalid_ids_and_console_controls(self):
        data = change({'username': 'tester'}, 'add', [A, 'Phone'])
        for did, name in [(A, 'Duplicate'), ('abc', 'Invalid'), (B, '\x1b[2J'), (B, 'x' * 65)]:
            with self.assertRaises(ValueError):
                change(data, 'add', [did, name])

    def test_rejects_impossible_threshold_without_changing_original(self):
        data = change({'username': 'tester'}, 'add', [A, 'Phone'])
        for threshold in ['0', '2', '1.5', '-1']:
            with self.assertRaises(ValueError):
                change(data, 'threshold', [threshold])
            self.assertEqual(data['approvalThreshold'], 1)

    def test_upgrade_preserves_multiple_ids_and_policy(self):
        data = change({'username': 'tester'}, 'add', [A, 'Phone'])
        data = change(data, 'add', [B, 'Backup'])
        data = change(data, 'threshold', ['2'])
        self.assertEqual(change(data, 'prepare', ['tester', '']), data)
        with self.assertRaises(ValueError):
            change(data, 'prepare', ['other', ''])
        other = change(data, 'prepare', ['other', A])
        self.assertEqual(other['approvalThreshold'], 1)
        self.assertEqual(len(other['allowedIds']), 1)

    def test_atomic_save_is_readable_and_leaves_no_temporary_file(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'account.json'
            data = change({'username': 'tester'}, 'add', [A, 'Phone'])
            manager['save'](path, data)
            self.assertEqual(json.loads(path.read_text()), data)
            self.assertEqual(path.stat().st_mode & 0o777, 0o644)
            self.assertEqual(list(path.parent.iterdir()), [path])


if __name__ == '__main__':
    unittest.main()
