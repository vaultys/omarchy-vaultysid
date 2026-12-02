"""Exercise the real stop branch with temporary helpers and no system writes."""
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

INSTALLER = (Path(__file__).resolve().parents[1] / 'install.sh').read_text()
STOP = INSTALLER.split('    stop)\n', 1)[1].split('    *)\n', 1)[0]


class StopTests(unittest.TestCase):
    def test_pam_failure_does_not_skip_other_pam_stacks_screens_or_services(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            log = root / 'trace'
            for name in ('pam-config', 'patch-screens'):
                helper = root / name
                helper.write_text('#!/bin/bash\nprintf "%s %s\\n" "${0##*/}" "$*" >> "$TRACE"\n'
                                  + ('[[ $2 != sddm ]]\n' if name == 'pam-config' else 'exit 0\n'))
                helper.chmod(0o755)
            (root / 'service').touch()
            script = ('set -euo pipefail\nlib=$FIXTURE\nunit=$FIXTURE/service\nvt=$FIXTURE/unused\n'
                      'services=(omarchy-lock-password sddm omarchy-login)\n'
                      'systemctl() { printf "systemctl %s\\n" "$*" >> "$TRACE"; }\n'
                      'die() { printf "%s\\n" "$*"; exit 1; }\n'
                      'case stop in\nstop)\n' + STOP + '\nesac\n')
            result = subprocess.run(['bash', '-c', script], capture_output=True, text=True,
                                    env={**os.environ, 'TRACE': str(log), 'FIXTURE': str(root)})
            self.assertNotEqual(result.returncode, 0)
            self.assertIn('cleanup was incomplete', result.stdout)
            actions = log.read_text()
            for service in ('omarchy-lock-password', 'sddm', 'omarchy-login'):
                self.assertIn('pam-config disable ' + service, actions)
            for screen in ('unlock', 'login', 'greetd'):
                self.assertIn('patch-screens disable ' + screen, actions)
            self.assertIn('systemctl disable --now vaultys-omarchy.service', actions)


if __name__ == '__main__':
    unittest.main()
