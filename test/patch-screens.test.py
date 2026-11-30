"""Exercise reversible lock-screen upgrades without editing system files."""
from pathlib import Path
import runpy
import unittest

patcher = runpy.run_path(str(Path(__file__).resolve().parents[1] / "native/patch-screens"))
marker = patcher["MARKER"]
patch = patcher["stock_hook"]

STOCK = '''import QtQuick
Item {
    id: root
    property bool inputEnabled: true
    property bool authenticatingPassword: false
    property string passwordText: ""
    property string failureMessage: ""
    signal submitPassword(string password)
    signal passwordTextEdited(string password)
    signal clearFailureRequested()
    signal wakeRequested()
    function forcePasswordFocus() {}
}
'''


class LockScreenPatchTests(unittest.TestCase):
    def test_enable_disable_preserves_stock_screen(self):
        enabled = patch("unlock", STOCK)
        self.assertIn("unlock/VaultysGreeterPanel.qml", enabled)
        self.assertEqual(marker.sub("", enabled), STOCK)

    def test_reapply_does_not_duplicate_the_panel(self):
        enabled = patch("unlock", STOCK)
        self.assertEqual(patch("unlock", marker.sub("", enabled)), enabled)

    def test_upgrade_replaces_old_inline_adapter(self):
        legacy = STOCK[:-2] + '''    // VAULTYSID BEGIN
    Loader { source: "file:///usr/local/lib/vaultys-omarchy/unlock/VaultysInline.qml" }
    // VAULTYSID END
}
'''
        upgraded = patch("unlock", marker.sub("", legacy))
        self.assertEqual(upgraded, patch("unlock", STOCK))

    def test_missing_password_fallback_hook_is_rejected(self):
        with self.assertRaises(ValueError):
            patch("unlock", STOCK.replace("    function forcePasswordFocus() {}\n", ""))


if __name__ == "__main__":
    unittest.main()
