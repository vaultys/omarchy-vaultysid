pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Controls
import QtQuick.Layouts

Pane {
    id: root
    property var account: ({installed: false, allowedIds: [], approvalThreshold: 1, username: ""})
    property bool busy: false
    property bool enrolling: false
    property bool updating: false
    property string page: "home"
    property string message: ""
    property string output: ""
    property string frame: ""
    property string selectedDid: ""
    property string confirmation: ""
    property var confirmationArgs: []
    property color foreground: systemColors.windowText
    property color muted: mix(backgroundColor, foreground, 0.6)
    property color accent: systemColors.highlight
    property color backgroundColor: systemColors.window
    property color borderColor: foreground
    property color dangerColor: systemColors.text
    property color warningColor: accent
    property string maintenanceKind: "update"
    readonly property color surfaceColor: mix(backgroundColor, foreground, 0.06)
    readonly property color hoverColor: mix(backgroundColor, foreground, 0.10)
    SystemPalette { id: systemColors; colorGroup: SystemPalette.Active }
    function mix(a, b, amount) {
        return Qt.rgba(a.r + (b.r - a.r) * amount, a.g + (b.g - a.g) * amount, a.b + (b.b - a.b) * amount, a.a)
    }
    readonly property bool editable: !busy && confirmation === ""
    signal action(string name, var args)
    signal closeRequested()
    signal cancelRequested()
    padding: 18
    implicitWidth: 400
    implicitHeight: main.implicitHeight + topPadding + bottomPadding
    font.family: "monospace"
    font.pixelSize: 12
    background: Rectangle { color: root.backgroundColor }
    palette.windowText: foreground
    palette.text: foreground
    palette.buttonText: foreground
    palette.button: root.surfaceColor
    palette.base: root.surfaceColor
    palette.window: root.backgroundColor
    palette.placeholderText: root.muted
    palette.light: root.hoverColor
    palette.midlight: root.hoverColor
    palette.mid: root.muted
    palette.dark: root.backgroundColor
    palette.shadow: root.backgroundColor
    palette.highlight: accent
    palette.highlightedText: root.backgroundColor
    Keys.onEscapePressed: {
        if (confirmation !== "") confirmation = ""
        else if (page !== "home" && !enrolling) page = "home"
        else closeRequested()
    }

    component Divider: Rectangle {
        Layout.fillWidth: true
        implicitHeight: 1
        color: Qt.rgba(root.borderColor.r, root.borderColor.g, root.borderColor.b, root.borderColor.a * 0.22)
    }
    component MenuRow: AbstractButton {
        id: row
        property string value: ""
        property bool chevron: true
        property bool destructive: false
        Layout.fillWidth: true
        implicitHeight: 40
        leftPadding: 8
        rightPadding: 8
        font: root.font
        hoverEnabled: true
        background: Rectangle { color: row.hovered || row.visualFocus ? root.hoverColor : "transparent" }
        contentItem: RowLayout {
            spacing: 10
            Label {
                text: row.text
                textFormat: Text.PlainText
                color: row.destructive ? root.dangerColor : root.foreground
                font: row.font
                Layout.fillWidth: true
                opacity: row.enabled ? 1 : 0.4
            }
            Label {
                text: row.value
                textFormat: Text.PlainText
                color: root.muted
                font: row.font
                elide: Text.ElideRight
                Layout.maximumWidth: row.width * 0.48
            }
            Label { visible: row.chevron; text: "›"; color: root.accent; font.pixelSize: 16 }
        }
        Accessible.name: text + (value ? ", " + value : "")
    }
    component ActionButton: Button {
        id: control
        flat: true
        font: root.font
        padding: 10
        hoverEnabled: true
        background: Rectangle { color: control.hovered || control.visualFocus ? root.hoverColor : root.surfaceColor; radius: 2 }
        contentItem: Label { text: control.text; font: control.font; color: root.accent; horizontalAlignment: Text.AlignHCenter; opacity: control.enabled ? 1 : 0.4 }
    }
    component Note: Label {
        Layout.fillWidth: true
        wrapMode: Text.Wrap
        textFormat: Text.PlainText
        color: root.muted
        font.pixelSize: 11
        lineHeight: 1.25
    }

    function confirm(name, args) {
        confirmation = name
        confirmationArgs = args
    }
    function back() {
        if (enrolling) cancelRequested()
        page = "home"
        confirmation = ""
    }
    onAccountChanged: {
        Qt.callLater(function() { threshold.value = root.account.approvalThreshold || 1 })
        if (!account.allowedIds.some(function(entry) { return entry.did === selectedDid })) selectedDid = ""
    }

    ColumnLayout {
        id: main
        anchors.fill: parent
        spacing: 10
        RowLayout {
            Layout.fillWidth: true
            spacing: 12
            Image { source: "assets/vaultys.svg"; sourceSize: Qt.size(24, 24); Layout.preferredWidth: 24; Layout.preferredHeight: 24 }
            ColumnLayout {
                spacing: 3
                Layout.fillWidth: true
                Label { text: "VaultysID"; font.bold: true; font.pixelSize: 14; color: root.foreground; Layout.fillWidth: true }
                Label {
                    Layout.fillWidth: true
                    text: root.account.username ? "LOCAL · " + root.account.username : "LOCAL AUTHENTICATION"
                    textFormat: Text.PlainText
                    font.pixelSize: 9
                    font.letterSpacing: 1.3
                    color: root.accent
                }
            }
            Rectangle {
                Layout.preferredWidth: 7
                Layout.preferredHeight: 7
                color: root.busy ? root.warningColor : root.account.installed ? root.accent : root.muted
                Accessible.role: Accessible.StaticText
                Accessible.name: root.busy ? "Operation in progress" : root.account.installed ? "Installed" : "Not installed"
            }
        }
        Divider {}
        MenuRow {
            visible: root.page !== "home"
            text: "‹  " + ({identities: "Allowed identities", enroll: "Enroll a VaultysID", known: "Add a known identity", policy: "Approval policy", screens: "Screens", diagnostics: "Diagnostics", activity: "Activity"}[root.page] || "VaultysID")
            chevron: false
            onClicked: root.back()
        }
        Note { visible: root.message !== ""; text: root.message; color: root.foreground }
        RowLayout {
            visible: root.busy
            BusyIndicator { running: root.busy; Layout.preferredWidth: 18; Layout.preferredHeight: 18 }
            Note { text: root.updating ? (root.maintenanceKind === "remove" ? "Removing plugin…" : "Updating from repository…") : root.enrolling ? "Waiting for approval…" : "Working…" }
            ActionButton { visible: root.enrolling; text: "Cancel enrollment"; onClicked: root.cancelRequested() }
        }
        ColumnLayout {
            visible: root.confirmation !== ""
            Layout.fillWidth: true
            spacing: 10
            Note {
                color: root.foreground
                text: root.confirmation === "install" ? "Install dependencies and authentication services?"
                    : root.confirmation === "update" ? "Fetch the latest repository code and reinstall system files? Local changes will be preserved."
                    : root.confirmation === "remove-plugin" ? "Restore stock PAM and screens, stop VaultysID services, and remove this plugin? Enrolled IDs are retained."
                    : root.confirmation === "stop" ? "Disable VaultysID and restore the stock screens?"
                    : root.confirmation === "remove-id" ? "Remove this allowed identity?\n" + root.confirmationArgs[0]
                    : root.confirmation === "threshold" ? "Require " + root.confirmationArgs[0] + " distinct approvals for each sign-in?"
                    : root.confirmation === "add-id" ? "Allow this identity without QR enrollment?\n" + root.confirmationArgs[0]
                    : "Enable the selected authentication screens?"
            }
            RowLayout {
                ActionButton { text: "Confirm"; enabled: !root.busy; onClicked: { const action = root.confirmation; root.confirmation = ""; root.action(action, root.confirmationArgs) } }
                ActionButton { text: "Cancel"; onClicked: root.confirmation = "" }
            }
            Divider {}
        }
        ScrollView {
            id: scroll
            Layout.fillWidth: true
            Layout.fillHeight: true
            implicitHeight: Math.min(510, contentColumn.implicitHeight)
            clip: true
            contentWidth: availableWidth
            ColumnLayout {
                id: contentColumn
                width: scroll.availableWidth
                spacing: 8
                ColumnLayout {
                    visible: root.page === "home" && !root.updating
                    Layout.fillWidth: true
                    spacing: 0
                    MenuRow { visible: root.account.installed; text: "Allowed identities"; value: String(root.account.allowedIds.length); enabled: root.editable; onClicked: root.page = "identities" }
                    MenuRow { visible: root.account.installed; text: "Required approvals"; value: root.account.approvalThreshold + " of " + root.account.allowedIds.length; enabled: root.editable; onClicked: root.page = "policy" }
                    MenuRow { visible: root.account.installed; text: "Screens"; value: "Manage"; enabled: root.editable; onClicked: root.page = "screens" }
                    Divider { visible: root.account.installed }
                    MenuRow { visible: root.account.installed; text: "Logs & diagnostics"; enabled: root.editable; onClicked: root.page = "diagnostics" }
                    Divider { visible: root.account.installed }
                    MenuRow {
                        text: root.account.installed ? "Update VaultysID" : "Install VaultysID"
                        value: root.account.installedRevision || ""
                        enabled: root.editable
                        onClicked: root.confirm(root.account.installed ? "update" : "install", [])
                    }
                    MenuRow { visible: !!root.account.managedPlugin; text: "Remove plugin"; destructive: true; enabled: root.editable; onClicked: root.confirm("remove-plugin", []) }
                    Note { visible: !root.account.installed; text: "Set up sign-in and unlocking with your VaultysID. Installation requires administrator authorization."; topPadding: 10 }
                }
                ColumnLayout {
                    visible: root.page === "identities" && !root.enrolling
                    enabled: root.editable
                    Layout.fillWidth: true
                    spacing: 8
                    Note { visible: root.account.allowedIds.length === 0; text: "No identities enrolled yet. Add your first phone below." }
                    Repeater {
                        model: root.account.allowedIds
                        delegate: RadioDelegate {
                            id: identity
                            required property var modelData
                            Layout.fillWidth: true
                            checked: root.selectedDid === modelData.did
                            text: modelData.label || "VaultysID"
                            padding: 8
                            indicator: Item {}
                            background: Rectangle { color: identity.checked || identity.hovered ? root.surfaceColor : "transparent" }
                            contentItem: ColumnLayout {
                                spacing: 5
                                Label { text: identity.text; textFormat: Text.PlainText; color: root.foreground; font: root.font }
                                Label { text: identity.modelData.did; textFormat: Text.PlainText; color: root.muted; font.pixelSize: 10; wrapMode: Text.WrapAnywhere; Layout.fillWidth: true }
                            }
                            onClicked: { root.selectedDid = modelData.did; identityName.text = modelData.label || "" }
                        }
                    }
                    TextField { id: identityName; objectName: "identityName"; visible: root.selectedDid !== ""; Layout.fillWidth: true; placeholderText: "Identity name"; maximumLength: 64; Accessible.name: placeholderText }
                    RowLayout {
                        visible: root.selectedDid !== ""
                        ActionButton { text: "Rename"; onClicked: root.action("rename-id", [root.selectedDid, identityName.text]) }
                        ActionButton { text: "Remove"; onClicked: root.confirm("remove-id", [root.selectedDid]) }
                    }
                    Divider {}
                    MenuRow { text: "Enroll a VaultysID"; onClicked: root.page = "enroll" }
                    MenuRow { text: "Add a known identity"; onClicked: root.page = "known" }
                }
                ColumnLayout {
                    visible: root.page === "enroll" && !root.enrolling
                    enabled: root.editable
                    Layout.fillWidth: true
                    spacing: 12
                    Note { text: "Scan the QR with the phone you want to allow, then approve in VaultysID." }
                    TextField { id: enrollmentName; objectName: "enrollmentName"; Layout.fillWidth: true; placeholderText: "Name for this VaultysID"; maximumLength: 64; Accessible.name: placeholderText }
                    ComboBox { id: mode; model: ["PeerJS", "Bluetooth LE"]; Layout.fillWidth: true }
                    ActionButton { text: "Enroll by QR"; onClicked: root.action("enroll", [enrollmentName.text, mode.currentIndex === 1 ? "ble" : "peerjs"]) }
                }
                ColumnLayout {
                    visible: root.page === "known"
                    enabled: root.editable
                    Layout.fillWidth: true
                    spacing: 12
                    Note { text: "Only add a full DID or fingerprint whose owner you trust." }
                    TextField { id: knownName; Layout.fillWidth: true; placeholderText: "Identity name"; maximumLength: 64; Accessible.name: placeholderText }
                    TextField { id: did; objectName: "knownDid"; Layout.fillWidth: true; placeholderText: "Full DID or fingerprint"; maximumLength: 128; Accessible.name: placeholderText }
                    ActionButton { text: "Add known ID"; enabled: did.text.trim().length > 0; onClicked: root.confirm("add-id", [did.text, knownName.text]) }
                }
                ColumnLayout {
                    visible: root.page === "policy"
                    enabled: root.editable
                    Layout.fillWidth: true
                    spacing: 12
                    Note { text: "Each distinct allowed identity counts once. Password recovery remains available." }
                    RowLayout {
                        SpinBox { id: threshold; objectName: "approvalThreshold"; from: 1; to: Math.max(1, root.account.allowedIds.length); editable: true }
                        Label { text: "of " + root.account.allowedIds.length + " identities"; color: root.muted; Layout.fillWidth: true }
                    }
                    ActionButton { text: "Apply"; enabled: root.account.allowedIds.length > 0; onClicked: root.confirm("threshold", [String(threshold.value)]) }
                }
                ColumnLayout {
                    visible: root.page === "screens"
                    enabled: root.editable
                    Layout.fillWidth: true
                    spacing: 12
                    Note { text: "Enable the screens you use. Sign out and back in after changing the lock screen." }
                    ComboBox { id: screens; model: ["Login and unlock", "Login screen", "Unlock screen"]; Layout.fillWidth: true }
                    ActionButton { text: "Enable selected screens"; onClicked: root.confirm("enable-native", [["both", "login", "unlock"][screens.currentIndex]]) }
                    Divider {}
                    MenuRow { text: "Restore stock screens"; destructive: true; onClicked: root.confirm("stop", []) }
                }
                ColumnLayout {
                    visible: root.page === "diagnostics"
                    enabled: root.editable
                    Layout.fillWidth: true
                    spacing: 0
                    MenuRow { text: "Status"; value: "System & services"; onClicked: root.action("diagnostics", ["status"]) }
                    MenuRow { text: "Current boot"; value: "Logs"; onClicked: root.action("diagnostics", ["logs"]) }
                    MenuRow { text: "Previous boot"; value: "Logs"; onClicked: root.action("diagnostics", ["previous"]) }
                    Divider {}
                    MenuRow { text: "Export report to share"; onClicked: root.action("diagnostics", ["export"]) }
                    Note { text: "Common credentials and identifiers are filtered. Review reports before sharing."; topPadding: 12 }
                }
                Image {
                    visible: root.frame !== ""
                    source: root.frame
                    Layout.alignment: Qt.AlignHCenter
                    Layout.preferredWidth: Math.min(280, root.availableWidth - 20)
                    Layout.preferredHeight: Layout.preferredWidth
                    fillMode: Image.PreserveAspectFit
                    cache: false
                    smooth: false
                }
                TextArea {
                    visible: root.page === "activity" && root.output !== ""
                    text: root.output
                    readOnly: true
                    selectByMouse: true
                    wrapMode: TextEdit.WrapAnywhere
                    textFormat: TextEdit.PlainText
                    font.pixelSize: 11
                    Layout.fillWidth: true
                    Accessible.name: "Operation output and diagnostic logs"
                }
                MenuRow { visible: root.output !== "" && root.page !== "activity"; text: "View activity"; onClicked: root.page = "activity" }
            }
        }
    }
}
