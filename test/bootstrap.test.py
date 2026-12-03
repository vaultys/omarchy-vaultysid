"""Execute the documented bootstrap with fake sudo/transport and real SHA-256.
No system paths are modified and no downloaded code is executed.
"""
import hashlib
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import unittest

README = (Path(__file__).resolve().parents[1] / 'README.md').read_text()
BOOTSTRAP = README.split('### One-time trusted bootstrap', 1)[1].split('```bash\n', 1)[1].split('```', 1)[0]

SHIM = r'''
sudo() {
  local cmd=$1
  shift
  case "$cmd" in
    /usr/bin/install) printf 'prepare\n' >> "$TRACE" ;;
    /usr/bin/mktemp) /usr/bin/mktemp -d "$FIXTURE/.bootstrap.XXXXXXXX" ;;
    /usr/bin/curl)
      local target=""
      while (( $# )); do
        if [[ $1 == --output ]]; then target=$2; break; fi
        shift
      done
      printf 'download\n' >> "$TRACE"
      case "$TRANSFER" in
        fail) printf 'partial' > "$target"; return 22 ;;
        empty-fail) return 22 ;;
        mismatch) printf 'wrong helper' > "$target" ;;
        success) printf '%s' "$PAYLOAD" > "$target" ;;
      esac
      ;;
    /usr/bin/sha256sum)
      printf 'verify\n' >> "$TRACE"
      "$TEST_PYTHON" "$FIXTURE/checksum.py"
      ;;
    /usr/bin/chown) printf 'chown\n' >> "$TRACE" ;;
    /usr/bin/chmod) printf 'chmod\n' >> "$TRACE" ;;
    /usr/bin/mv)
      printf 'publish\n' >> "$TRACE"
      /bin/cp "$3" "$FIXTURE/installed"
      /bin/rm "$3"
      ;;
    /usr/local/lib/vaultys-omarchy/release-install) printf 'execute\n' >> "$TRACE" ;;
    /usr/bin/rm) /bin/rm "$2" ;;
    /usr/bin/rmdir) /bin/rmdir "$2" ;;
    *) printf 'Unexpected privileged command: %s\n' "$cmd" >&2; return 1 ;;
  esac
}
'''


class BootstrapTests(unittest.TestCase):
    def run_bootstrap(self, transfer):
        payload = 'reviewed installer bytes'
        digest = hashlib.sha256(payload.encode()).hexdigest()
        # Substitute only the checksum literal to model a reviewed test helper;
        # execute the README's actual fail-closed flow, not a rewritten copy.
        script = re.sub(r"readonly bootstrap_sha256='[a-f0-9]{64}'", f"readonly bootstrap_sha256='{digest}'", BOOTSTRAP)
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / 'installed').write_text('previous trusted installer')
            (root / 'release-install.new').write_text('stale failed download')
            (root / 'checksum.py').write_text(
                'import hashlib, pathlib, sys\n'
                'digest, filename = sys.stdin.readline().rstrip().split("  ", 1)\n'
                'sys.exit(0 if hashlib.sha256(pathlib.Path(filename).read_bytes()).hexdigest() == digest else 1)\n')
            result = subprocess.run(['bash', '-c', SHIM + '\n' + script], capture_output=True, text=True,
                                    env={**os.environ, 'FIXTURE': directory, 'TRACE': str(root / 'trace'),
                                         'TRANSFER': transfer, 'PAYLOAD': payload, 'TEST_PYTHON': sys.executable})
            trace = (root / 'trace').read_text().splitlines()
            installed = (root / 'installed').read_text()
            self.assertEqual((root / 'release-install.new').read_text(), 'stale failed download')
            self.assertEqual(list(root.glob('.bootstrap.*')), [])
            return result, trace, installed

    def test_source_and_checksum_are_literal_immutable_review_pins(self):
        self.assertRegex(BOOTSTRAP, r"readonly bootstrap_revision='[a-f0-9]{40}'")
        self.assertRegex(BOOTSTRAP, r"readonly bootstrap_sha256='[a-f0-9]{64}'")
        self.assertNotIn('/main/', BOOTSTRAP)
        self.assertIn('${bootstrap_revision}/native/release-install', BOOTSTRAP)
        self.assertIn('sha256sum --check --strict', BOOTSTRAP)

    def test_failed_transfer_preserves_existing_helper_and_never_executes(self):
        for mode in ('fail', 'empty-fail'):
            with self.subTest(mode=mode):
                result, trace, installed = self.run_bootstrap(mode)
                self.assertEqual(result.returncode, 22, result.stderr)
                self.assertEqual(trace, ['prepare', 'download'])
                self.assertEqual(installed, 'previous trusted installer')

    def test_bad_checksum_preserves_existing_helper_and_never_executes(self):
        result, trace, installed = self.run_bootstrap('mismatch')
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(trace, ['prepare', 'download', 'verify'])
        self.assertEqual(installed, 'previous trusted installer')

    def test_verified_helper_is_published_before_it_runs(self):
        result, trace, installed = self.run_bootstrap('success')
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(trace, ['prepare', 'download', 'verify', 'chown', 'chmod', 'publish', 'execute'])
        self.assertEqual(installed, 'reviewed installer bytes')


if __name__ == '__main__':
    unittest.main()
