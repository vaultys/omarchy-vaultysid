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
        text: ""
        hasVisualContent: true
        fixedWidth: root.vertical ? -1 : 40
        fixedHeight: root.vertical ? 40 : -1
        tooltipText: "Configure VaultysIDs and required approvals"
        Accessible.name: "Configure VaultysID"
        Image {
            anchors.centerIn: parent
            width: 24
            height: 24
            source: Qt.resolvedUrl("assets/vaultys.svg")
            fillMode: Image.PreserveAspectFit
            sourceSize: Qt.size(48, 48)
        }
        onPressed: function(mouseButton) {
            if (mouseButton !== Qt.LeftButton) return
            const script = decodeURIComponent(String(Qt.resolvedUrl("setup.sh")).replace(/^file:\/\//, ""))
            Quickshell.execDetached(["xdg-terminal-exec", "bash", script])
        }
    }
}
