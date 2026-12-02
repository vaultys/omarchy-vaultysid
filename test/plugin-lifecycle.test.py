import importlib.machinery
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

loader = importlib.machinery.SourceFileLoader('lifecycle', str(Path(__file__).resolve().parents[1] / 'native/plugin-lifecycle'))
spec = importlib.util.spec_from_loader(loader.name, loader)
lifecycle = importlib.util.module_from_spec(spec)
loader.exec_module(lifecycle)


class LifecycleTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.plugin = self.root / 'plugins/vaultys.vaultysid'
        self.plugin.mkdir(parents=True)
        self.record = self.root / 'plugin-install.json'
        for target, value in [('RECORD', self.record), ('managed_path', lambda user: self.plugin)]:
            mock = patch.object(lifecycle, target, value)
            mock.start()
            self.addCleanup(mock.stop)

    def test_present_plugin_is_not_treated_as_removal_or_disable(self):
        lifecycle.bind('tester', self.plugin)
        self.assertEqual(json.loads(self.record.read_text()), {'username': 'tester'})
        with patch.object(lifecycle.subprocess, 'run') as command:
            lifecycle.check()
        command.assert_not_called()

    def test_removal_restores_system_auth_using_installed_helper(self):
        lifecycle.bind('tester', self.plugin)
        self.plugin.rmdir()
        with patch.object(lifecycle.subprocess, 'run') as command:
            lifecycle.check()
        command.assert_called_once_with([lifecycle.CONTROLLER, 'stop'], check=True, timeout=90)

    def test_missing_home_or_parent_is_not_assumed_to_be_removal(self):
        lifecycle.bind('tester', self.plugin)
        self.plugin.parent.rename(self.root / 'unavailable-home')
        with patch.object(lifecycle.subprocess, 'run') as command:
            lifecycle.check()
        command.assert_not_called()

    def test_standalone_install_does_not_bind_to_deleted_checkout(self):
        lifecycle.bind('tester', self.plugin)
        standalone = self.root / 'standalone'
        standalone.mkdir()
        lifecycle.bind('tester', standalone)
        self.assertFalse(self.record.exists())
        with patch.object(lifecycle.subprocess, 'run') as command:
            lifecycle.check()
        command.assert_not_called()

    def test_symlink_removal_leaves_source_alone_and_still_restores_pam(self):
        self.plugin.rmdir()
        source = self.root / 'development-checkout'
        source.mkdir()
        self.plugin.symlink_to(source, target_is_directory=True)
        lifecycle.bind('tester', source)
        self.plugin.unlink()
        with patch.object(lifecycle.subprocess, 'run') as command:
            lifecycle.check()
        self.assertTrue(source.is_dir())
        command.assert_called_once()


if __name__ == '__main__':
    unittest.main()
