import QtQuick
import Quickshell
import qs.Ui

BarWidget {
    id: root
    moduleName: "vaultys.vaultysid"
    implicitWidth: button.implicitWidth
    implicitHeight: button.implicitHeight

    WidgetButton {
        id: button
        anchors.fill: parent
        bar: root.bar
        text: "VaultysID"
        tooltipText: "Set up VaultysID sign-in and unlocking"
        onPressed: function(mouseButton) {
            if (mouseButton !== Qt.LeftButton) return
            const script = decodeURIComponent(String(Qt.resolvedUrl("setup.sh")).replace(/^file:\/\//, ""))
            Quickshell.execDetached(["xdg-terminal-exec", "bash", script])
        }
    }
}
