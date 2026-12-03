import QtQuick
import Quickshell
import Quickshell.Io
import qs.Ui
import qs.Commons as Commons

BarWidget {
    id: root
    moduleName: "vaultys.vaultysid"
    implicitWidth: button.implicitWidth
    implicitHeight: button.implicitHeight
    property bool opened: false
    property string activeAction: ""
    property string stderrText: ""
    property bool receivedResult: false
    property string updateState: "idle"
    property string lastUpdate: ""
    property string maintenanceKind: "update"
    readonly property bool updating: updateState === "running"
    readonly property string directory: decodeURIComponent(String(Qt.resolvedUrl(".")).replace(/^file:\/\//, ""))

    function open() {
        if (bar && bar.sessionLocked) return
        opened = true
        refresh()
        pollUpdate()
    }
    function close() {
        if (activeAction === "enroll" && operation.running) operation.write("cancel\n")
        opened = false
    }
    function refresh() {
        if (!statusProcess.running) statusProcess.running = true
    }
    function pollUpdate() {
        if (!updateStatus.running) updateStatus.running = true
    }
    function showUpdate(value) {
        if (value.event !== "update" || value.state === "idle") return
        const snapshot = JSON.stringify(value)
        if (snapshot === lastUpdate) return
        lastUpdate = snapshot
        updateState = value.state
        maintenanceKind = value.kind || "update"
        management.message = value.stage || "Updating VaultysID…"
        management.output = value.output || ""
        if (value.state === "running") management.page = "activity"
        if (value.state !== "running") refresh()
    }
    Component.onCompleted: pollUpdate()
    Timer { interval: 1500; repeat: true; running: root.opened || root.updating; onTriggered: root.pollUpdate() }
    function act(action, args) {
        if (operation.running || updating) return
        if ((action === "install" || action === "update") && !management.account.trustedInstaller) {
            management.page = "activity"
            management.message = "Install the trusted system installer first."
            management.output = "Follow the one-time trusted bootstrap in the README:\nhttps://github.com/vaultys/omarchy-vaultysid#one-time-trusted-bootstrap-also-required-for-older-installations\n\nCheckout scripts are never elevated for installation."
            return
        }
        activeAction = action
        stderrText = ""
        receivedResult = false
        management.output = ""
        management.frame = ""
        if (action === "diagnostics" || action === "update" || action === "install" || action === "remove-plugin") management.page = "activity"
        management.message = action === "update" ? "Starting repository update…"
            : action === "enroll" ? "Authorize enrollment, then scan the QR." : "Waiting for administrator authorization…"
        operation.command = action === "update" || action === "remove-plugin"
            ? ["/usr/bin/python3", "-I", directory + "native/updater", "start", directory, action === "remove-plugin" ? "remove" : "update"]
            : action === "install"
            ? ["pkexec", "/usr/local/lib/vaultys-omarchy/release-install"]
            : ["pkexec", "/usr/local/lib/vaultys-omarchy/gui", action].concat(args)
        operation.running = true
    }

    Connections {
        target: root.bar
        // Older shells (4.5) expose no sessionLocked on the bar; skip the warning there.
        ignoreUnknownSignals: true
        function onSessionLockedChanged() { if (root.bar.sessionLocked) root.close() }
    }

    Process {
        id: updateStatus
        command: ["/usr/bin/python3", "-I", root.directory + "native/updater", "status"]
        stdout: SplitParser {
            onRead: function(line) {
                try { root.showUpdate(JSON.parse(line)) } catch (error) { /* retain the last valid job status */ }
            }
        }
    }

    Process {
        id: statusProcess
        command: ["/usr/bin/python3", "-I", root.directory + "native/gui", "state"]
        stdout: SplitParser {
            onRead: function(line) {
                try {
                    const value = JSON.parse(line)
                    if (value.event === "state") management.account = value
                    else if (value.event === "result") management.message = value.output
                } catch (error) { management.message = "Unable to read VaultysID configuration." }
            }
        }
    }

    Process {
        id: operation
        stdinEnabled: true
        stdout: SplitParser {
            onRead: function(line) {
                try {
                    const value = JSON.parse(line)
                    if (value.event === "update") {
                        root.receivedResult = true
                        root.showUpdate(value)
                    } else if (value.event === "enrollment") {
                        management.frame = value.frame
                        management.message = value.message
                    } else if (value.event === "result") {
                        root.receivedResult = true
                        management.message = value.ok ? "Completed." : "The operation did not complete."
                        management.output = value.output || ""
                    } else root.stderrText += line + "\n"
                } catch (error) { root.stderrText += line + "\n" }
            }
        }
        stderr: SplitParser { onRead: function(line) { root.stderrText += line + "\n" } }
        onExited: function(exitCode, exitStatus) {
            management.frame = ""
            if (!root.receivedResult) {
                management.message = exitCode === 0 ? "Completed." : "Authorization cancelled or operation failed."
                management.output = root.stderrText || "Check that polkit and its graphical authorization agent are running."
            }
            root.activeAction = ""
            root.refresh()
        }
    }

    KeyboardPanel {
        id: popup
        bar: root.bar
        owner: root
        anchorItem: button
        open: root.opened
        // Yield keyboard/pointer ownership to the graphical polkit prompt.
        // `yielding` only exists on newer shells (4.6+); bind it dynamically so
        // the widget still loads on Omarchy 4.5, where the property is absent.
        Component.onCompleted: {
            if ("yielding" in popup)
                popup.yielding = Qt.binding(function() { return operation.running || root.updating })
        }
        focusTarget: management
        contentWidth: fittedContentWidth(400)
        contentHeight: fittedContentHeight(management.implicitHeight, 700)

        Management {
            id: management
            anchors.fill: parent
            // KeyboardPanel paints the themed surface, including its alpha.
            background: Item {}
            font.family: root.bar && root.bar.fontFamily ? root.bar.fontFamily : "monospace"
            foreground: Commons.Color.popups.text
            backgroundColor: Commons.Color.popups.background
            accent: Commons.Color.accent
            muted: Commons.Color.muted
            borderColor: Commons.Color.popups.border
            dangerColor: Commons.Color.urgent
            warningColor: Commons.Color.warning !== undefined ? Commons.Color.warning : Commons.Color.accent
            maintenanceKind: root.maintenanceKind
            busy: operation.running || root.updating
            enrolling: root.activeAction === "enroll"
            updating: root.updating || root.activeAction === "update" || root.activeAction === "remove-plugin"
            onAction: function(name, args) { root.act(name, args) }
            onCloseRequested: root.close()
            onCancelRequested: if (operation.running) operation.write("cancel\n")
        }
    }

    WidgetButton {
        id: button
        anchors.fill: parent
        bar: root.bar
        text: ""
        active: root.opened
        hasVisualContent: true
        fixedWidth: root.vertical ? -1 : 40
        fixedHeight: root.vertical ? 40 : -1
        tooltipText: "Manage VaultysID"
        Accessible.name: "Manage VaultysID"
        Image {
            anchors.centerIn: parent
            width: 24
            height: 24
            source: Qt.resolvedUrl("assets/vaultys.svg")
            fillMode: Image.PreserveAspectFit
            sourceSize: Qt.size(48, 48)
        }
        onPressed: function(mouseButton) {
            if (mouseButton === Qt.LeftButton) root.opened ? root.close() : root.open()
        }
    }
}
