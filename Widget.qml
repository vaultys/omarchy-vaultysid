import QtQuick
import Quickshell
import Quickshell.Io
import qs.Ui

BarWidget {
    id: root
    moduleName: "vaultys.vaultysid"
    implicitWidth: button.implicitWidth
    implicitHeight: button.implicitHeight
    property bool opened: false
    property string activeAction: ""
    property string stderrText: ""
    property bool receivedResult: false
    readonly property string directory: decodeURIComponent(String(Qt.resolvedUrl(".")).replace(/^file:\/\//, ""))

    function open() {
        if (bar && bar.sessionLocked) return
        opened = true
        refresh()
    }
    function close() {
        if (activeAction === "enroll" && operation.running) operation.write("cancel\n")
        opened = false
    }
    function refresh() {
        if (!statusProcess.running) statusProcess.running = true
    }
    function act(action, args) {
        if (operation.running) return
        activeAction = action
        stderrText = ""
        receivedResult = false
        management.output = ""
        management.frame = ""
        management.message = action === "enroll" ? "Authorize enrollment, then scan the QR." : "Waiting for administrator authorization…"
        operation.command = action === "install"
            ? ["pkexec", "/usr/bin/bash", directory + "native/gui-install"]
            : ["pkexec", "/usr/local/lib/vaultys-omarchy/gui", action].concat(args)
        operation.running = true
    }

    Connections {
        target: root.bar
        function onSessionLockedChanged() { if (root.bar.sessionLocked) root.close() }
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
                    if (value.event === "enrollment") {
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
        yielding: operation.running
        focusTarget: management
        contentWidth: fittedContentWidth(560)
        contentHeight: cappedContentHeight(700)

        Management {
            id: management
            anchors.fill: parent
            busy: operation.running
            enrolling: root.activeAction === "enroll"
            onAction: function(name, args) { root.act(name, args) }
            onRefreshRequested: root.refresh()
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
