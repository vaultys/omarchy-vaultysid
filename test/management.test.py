"""Optional Qt 6 UI checks: run with a Python environment containing PySide6."""
import os
from pathlib import Path
import unittest

os.environ.setdefault('QT_QPA_PLATFORM', 'offscreen')
os.environ.setdefault('QT_QUICK_BACKEND', 'software')
os.environ.setdefault('QT_QUICK_CONTROLS_STYLE', 'Basic')
try:
    from PySide6.QtCore import QObject, QUrl
    from PySide6.QtGui import QGuiApplication, QColor
    from PySide6.QtQuick import QQuickView
    from PySide6.QtTest import QTest
except ImportError:
    QGuiApplication = None


@unittest.skipIf(QGuiApplication is None, 'PySide6 is required for UI tests')
class ManagementTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = QGuiApplication.instance() or QGuiApplication([])

    def setUp(self):
        self.view = QQuickView()
        self.view.setResizeMode(QQuickView.SizeRootObjectToView)
        self.view.setSource(QUrl.fromLocalFile(str(Path(__file__).resolve().parents[1] / 'Management.qml')))
        self.assertNotEqual(self.view.status(), QQuickView.Error)
        self.view.resize(380, 600)
        self.view.show()
        self.root = self.view.rootObject()
        self.root.setProperty('account', {'installed': True, 'username': 'tester', 'approvalThreshold': 2,
                                         'allowedIds': [{'did': 'did:vaultys:' + c * 40, 'label': label}
                                                        for c, label in [('a', 'Phone'), ('b', 'Backup'), ('c', 'Work')]]})
        self.events = []
        self.root.action.connect(lambda name, args: self.events.append((name, args.toVariant())))
        QTest.qWait(20)

    def tearDown(self):
        self.view.close()
        self.view.deleteLater()
        self.app.processEvents()

    def button(self, text):
        return next(obj for obj in self.root.findChildren(QObject) if hasattr(obj, 'clicked')
                    and obj.property('text') == text)

    def field(self, name):
        return self.root.findChild(QObject, name)

    def test_existing_threshold_survives_identity_count_refresh(self):
        self.button('Required approvals').clicked.emit()
        self.assertEqual(self.root.property('page'), 'policy')
        self.assertEqual(self.field('approvalThreshold').property('value'), 2)
        self.field('approvalThreshold').setProperty('value', 3)
        self.button('Apply').clicked.emit()
        self.assertEqual(self.root.property('confirmation'), 'threshold')
        self.assertEqual(self.events, [])
        self.button('Confirm').clicked.emit()
        self.assertEqual(self.events, [('threshold', ['3'])])

    def test_enrollment_has_name_and_mode_and_disables_other_changes(self):
        self.button('Allowed identities').clicked.emit()
        self.button('Enroll a VaultysID').clicked.emit()
        self.field('enrollmentName').setProperty('text', 'New phone')
        self.button('Enroll by QR').clicked.emit()
        self.assertEqual(self.events, [('enroll', ['New phone', 'peerjs'])])
        self.root.setProperty('busy', True)
        self.root.setProperty('enrolling', True)
        self.assertFalse(self.button('Apply').property('enabled'))
        self.assertTrue(self.button('Cancel enrollment').property('visible'))
        cancelled = []
        self.root.cancelRequested.connect(lambda: cancelled.append(True))
        self.button('Cancel enrollment').clicked.emit()
        self.assertEqual(cancelled, [True])

    def test_remove_needs_explicit_confirmation(self):
        self.button('Allowed identities').clicked.emit()
        self.root.setProperty('selectedDid', 'did:vaultys:' + 'b' * 40)
        self.button('Remove').clicked.emit()
        self.assertEqual(self.events, [])
        self.button('Cancel').clicked.emit()
        self.assertEqual(self.root.property('confirmation'), '')
        self.button('Remove').clicked.emit()
        self.button('Confirm').clicked.emit()
        self.assertEqual(self.events, [('remove-id', ['did:vaultys:' + 'b' * 40])])

    def test_screen_changes_and_log_export_use_expected_actions(self):
        self.button('Screens').clicked.emit()
        self.button('Enable selected screens').clicked.emit()
        self.assertEqual(self.events, [])
        self.button('Confirm').clicked.emit()
        self.assertEqual(self.events[-1], ('enable-native', ['both']))
        self.root.setProperty('page', 'home')
        self.button('Logs & diagnostics').clicked.emit()
        self.button('Export report to share').clicked.emit()
        self.assertEqual(self.events[-1], ('diagnostics', ['export']))

    def test_update_requires_confirmation_and_has_a_distinct_action(self):
        self.button('Update VaultysID').clicked.emit()
        self.assertEqual(self.events, [])
        self.assertEqual(self.root.property('confirmation'), 'update')
        self.button('Confirm').clicked.emit()
        self.assertEqual(self.events, [('update', [])])

    def test_home_uses_compact_rows_without_refresh_or_close_buttons(self):
        self.assertEqual(self.root.property('page'), 'home')
        labels = [obj.property('text') for obj in self.root.findChildren(QObject) if hasattr(obj, 'clicked')]
        self.assertNotIn('Refresh', labels)
        self.assertNotIn('×', labels)
        self.assertLess(self.root.property('implicitHeight'), 380)

    def test_colors_update_without_recreating_popup(self):
        for background, foreground in [('#fbfaf4', '#292522'), ('#18232b', '#eeeeee')]:
            self.root.setProperty('backgroundColor', QColor(background))
            self.root.setProperty('foreground', QColor(foreground))
            QTest.qWait(20)
            self.assertEqual(self.root.property('background').property('color').name(), background)
            self.assertNotEqual(self.root.property('surfaceColor').name(), background)

    def test_managed_plugin_removal_requires_confirmation(self):
        account = self.root.property('account')
        if hasattr(account, 'toVariant'):
            account = account.toVariant()
        account['managedPlugin'] = True
        self.root.setProperty('account', account)
        self.button('Remove plugin').clicked.emit()
        self.assertEqual(self.events, [])
        self.button('Confirm').clicked.emit()
        self.assertEqual(self.events, [('remove-plugin', [])])


if __name__ == '__main__':
    unittest.main()
