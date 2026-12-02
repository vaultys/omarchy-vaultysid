pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Controls
import QtQuick.Layouts

Pane {
    id: root
    property var account: ({installed: false, allowedIds: [], approvalThreshold: 1, username: ""})
    property bool busy: false
    property bool enrolling: false
    property string message: ""
    property string output: ""
    property string frame: ""
    property string selectedDid: ""
    property string confirmation: ""
    property var confirmationArgs: []
    signal action(string name, var args)
    signal refreshRequested()
    signal closeRequested()
    signal cancelRequested()
    padding: 6
    background: Rectangle { color: "#191922"; radius: 8 }
    palette.windowText: "#f4f2fa"
    palette.text: "#f4f2fa"
    palette.buttonText: "#f4f2fa"
    palette.button: "#363044"
    palette.base: "#24212d"
    palette.window: "#191922"
    palette.placeholderText: "#aaa2b8"
    palette.light: "#4c3b64"
    palette.midlight: "#40324f"
    palette.mid: "#62566f"
    palette.dark: "#17131e"
    palette.shadow: "#100e15"
    palette.highlight: "#a68bd6"
    palette.highlightedText: "#191922"
    Keys.onEscapePressed: root.closeRequested()

    function confirm(name, args) {
        confirmation = name
        confirmationArgs = args
    }
    onAccountChanged: {
        // Let the new identity count update SpinBox.to before assigning value.
        Qt.callLater(function() { threshold.value = root.account.approvalThreshold || 1 })
        if (!account.allowedIds.some(function(entry) { return entry.did === selectedDid })) selectedDid = ""
    }

    ColumnLayout {
        anchors.fill: parent
        spacing: 10
        RowLayout {
            Image { source: "assets/vaultys.svg"; sourceSize: Qt.size(32, 32); Layout.preferredWidth: 32; Layout.preferredHeight: 32 }
            Label { text: "VaultysID"; font.pixelSize: 23; font.bold: true; Layout.fillWidth: true }
            Button { text: "Refresh"; enabled: !root.busy; onClicked: root.refreshRequested() }
            Button { text: "×"; Accessible.name: "Close VaultysID"; onClicked: root.closeRequested() }
        }
        Label {
            Layout.fillWidth: true
            text: root.account.username ? "Linux account: " + root.account.username : "Set up VaultysID to manage sign-in and unlocking."
            wrapMode: Text.Wrap
            textFormat: Text.PlainText
        }
        RowLayout {
            Button {
                text: root.account.installed ? "Update system files" : "Install VaultysID"
                enabled: !root.busy && root.confirmation === ""
                onClicked: root.confirm("install", [])
            }
            BusyIndicator { running: root.busy; visible: root.busy; Layout.preferredWidth: 28; Layout.preferredHeight: 28 }
            Label { visible: root.busy; text: "Working…" }
            Button { visible: root.busy && root.enrolling; text: "Cancel enrollment"; onClicked: root.cancelRequested() }
        }
        Label { visible: !root.account.installed; text: "Installation needs administrator authorization and installs system dependencies and services."; wrapMode: Text.Wrap; Layout.fillWidth: true }
        TabBar {
            id: tabs
            objectName: "managementTabs"
            Layout.fillWidth: true
            enabled: root.account.installed && !root.busy && root.confirmation === ""
            TabButton { text: "Identities" }
            TabButton { text: "Screens" }
            TabButton { text: "Diagnostics" }
        }
        ColumnLayout {
            visible: root.confirmation !== ""
            Layout.fillWidth: true
            Label {
                text: root.confirmation === "install" ? "Install/update dependencies and authentication services?"
                    : root.confirmation === "stop" ? "Disable VaultysID authentication and restore the stock screens?"
                    : root.confirmation === "remove-id" ? "Remove this allowed VaultysID?\n" + root.confirmationArgs[0]
                    : root.confirmation === "threshold" ? "Require " + root.confirmationArgs[0] + " distinct approvals for each login or unlock?"
                    : root.confirmation === "add-id" ? "Allow this identity to authenticate without QR enrollment?\n" + root.confirmationArgs[0]
                    : "Apply the selected screen changes?"
                wrapMode: Text.Wrap
                Layout.fillWidth: true
            }
            RowLayout {
                Button { text: "Confirm"; enabled: !root.busy; onClicked: { const action = root.confirmation; root.confirmation = ""; root.action(action, root.confirmationArgs) } }
                Button { text: "Cancel"; onClicked: root.confirmation = "" }
            }
        }
        ScrollView {
            id: scroll
            Layout.fillWidth: true
            Layout.fillHeight: true
            clip: true
            contentWidth: availableWidth
            ColumnLayout {
                width: scroll.availableWidth
                spacing: 10
                ColumnLayout {
                    visible: tabs.currentIndex === 0 && root.account.installed && !root.enrolling
                    enabled: !root.busy && root.confirmation === ""
                    Layout.fillWidth: true
                    Label { text: "Allowed VaultysIDs"; font.bold: true }
                    Label { visible: root.account.allowedIds.length === 0; text: "No identities enrolled yet. Add your first phone below."; wrapMode: Text.Wrap; Layout.fillWidth: true }
                    Repeater {
                        model: root.account.allowedIds
                        delegate: RadioDelegate {
                            required property var modelData
                            Layout.fillWidth: true
                            text: (modelData.label || "VaultysID") + "\n" + modelData.did
                            font.pixelSize: 12
                            checked: root.selectedDid === modelData.did
                            onClicked: { root.selectedDid = modelData.did; identityName.text = modelData.label || "" }
                        }
                    }
                    TextField { id: identityName; objectName: "identityName"; Layout.fillWidth: true; placeholderText: "Name for this VaultysID"; maximumLength: 64; Accessible.name: placeholderText }
                    RowLayout {
                        ComboBox { id: mode; model: ["PeerJS", "Bluetooth LE"]; Layout.fillWidth: true }
                        Button { text: "Enroll by QR"; onClicked: root.action("enroll", [identityName.text, mode.currentIndex === 1 ? "ble" : "peerjs"]) }
                    }
                    TextField { id: did; objectName: "knownDid"; Layout.fillWidth: true; placeholderText: "Full DID or fingerprint (to add a known ID)"; maximumLength: 128; Accessible.name: placeholderText }
                    RowLayout {
                        Button { text: "Add known ID"; enabled: did.text.trim().length > 0; onClicked: root.confirm("add-id", [did.text, identityName.text]) }
                        Button { text: "Rename"; enabled: root.selectedDid !== ""; onClicked: root.action("rename-id", [root.selectedDid, identityName.text]) }
                        Button { text: "Remove"; enabled: root.selectedDid !== ""; onClicked: root.confirm("remove-id", [root.selectedDid]) }
                    }
                    Label { text: "Required approvals"; font.bold: true }
                    RowLayout {
                        SpinBox { id: threshold; objectName: "approvalThreshold"; from: 1; to: Math.max(1, root.account.allowedIds.length); editable: true }
                        Label { text: "of " + root.account.allowedIds.length + " distinct VaultysIDs"; Layout.fillWidth: true }
                        Button { text: "Apply"; enabled: root.account.allowedIds.length > 0; onClicked: root.confirm("threshold", [String(threshold.value)]) }
                    }
                    Label { text: "Each allowed ID counts once. Password recovery remains available."; wrapMode: Text.Wrap; Layout.fillWidth: true }
                }
                ColumnLayout {
                    visible: tabs.currentIndex === 1 && root.account.installed
                    enabled: !root.busy && root.confirmation === ""
                    Layout.fillWidth: true
                    Label { text: "QR authentication screens"; font.bold: true }
                    Label { text: "Enable the screens you use. After changing the lock screen, sign out and back in to load it."; wrapMode: Text.Wrap; Layout.fillWidth: true }
                    ComboBox { id: screens; model: ["Login and unlock", "Login screen", "Unlock screen"]; Layout.fillWidth: true }
                    Button { text: "Enable selected screens"; onClicked: root.confirm("enable-native", [["both", "login", "unlock"][screens.currentIndex]]) }
                    Button { text: "Disable and restore stock screens"; onClicked: root.confirm("stop", []) }
                }
                ColumnLayout {
                    visible: tabs.currentIndex === 2 && root.account.installed
                    enabled: !root.busy && root.confirmation === ""
                    Layout.fillWidth: true
                    Label { text: "Logs and diagnostics"; font.bold: true }
                    RowLayout {
                        Button { text: "Status"; onClicked: root.action("diagnostics", ["status"]) }
                        Button { text: "Current boot"; onClicked: root.action("diagnostics", ["logs"]) }
                        Button { text: "Previous boot"; onClicked: root.action("diagnostics", ["previous"]) }
                    }
                    Button { text: "Export report to share"; onClicked: root.action("diagnostics", ["export"]) }
                    Label { text: "Common credentials and identifiers are filtered. Review exported reports before sharing."; wrapMode: Text.Wrap; Layout.fillWidth: true }
                }
                Image {
                    visible: root.frame !== ""
                    source: root.frame
                    Layout.alignment: Qt.AlignHCenter
                    Layout.preferredWidth: Math.min(300, root.availableWidth - 20)
                    Layout.preferredHeight: Layout.preferredWidth
                    fillMode: Image.PreserveAspectFit
                    cache: false
                    smooth: false
                }
                Label { visible: root.message !== ""; text: root.message; textFormat: Text.PlainText; wrapMode: Text.Wrap; Layout.fillWidth: true }
                TextArea {
                    visible: root.output !== ""
                    text: root.output
                    readOnly: true
                    selectByMouse: true
                    wrapMode: TextEdit.WrapAnywhere
                    textFormat: TextEdit.PlainText
                    font.pixelSize: 12
                    Layout.fillWidth: true
                    Accessible.name: "Operation output and diagnostic logs"
                }
            }
        }
    }
}
