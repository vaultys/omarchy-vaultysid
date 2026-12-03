import QtQuick

Item {
    id: root

    property bool showVaultys: false
    property bool showPasswordSwitch: false
    property bool authenticationEnabled: true
    property color backgroundColor: systemColors.window
    property color foregroundColor: systemColors.windowText
    property color accentColor: systemColors.highlight
    property color borderColor: foregroundColor
    SystemPalette { id: systemColors; colorGroup: SystemPalette.Active }

    signal selectVaultys()
    signal selectPassword()
    signal pointerMoved()
    // Emitted every few seconds while the QR is shown so the host screen can
    // hold off display blanking (the stock lock blanks 5 s after the last wake,
    // too short to scan). Bounded by keepAwakeMs after the last activity.
    signal keepAwake()
    signal approved(string username, string response)

    property int keepAwakeMs: 120000
    property bool emittingKeepAwake: false

    // Restart the keep-awake window on user activity; ignores the wake our own
    // keepAwake() triggers so the window cannot extend itself forever.
    function extendAwake() {
        if (emittingKeepAwake || !showVaultys) return
        keepAwakeWindow.restart()
    }

    onShowVaultysChanged: showVaultys ? keepAwakeWindow.restart() : keepAwakeWindow.stop()
    Component.onCompleted: if (showVaultys) keepAwakeWindow.restart()
    onPointerMoved: extendAwake()

    Timer { id: keepAwakeWindow; interval: root.keepAwakeMs }

    Timer {
        interval: 4000
        repeat: true
        running: keepAwakeWindow.running && root.showVaultys
        onTriggered: {
            root.emittingKeepAwake = true
            root.keepAwake()
            root.emittingKeepAwake = false
        }
    }

    function switchPanel() {
        if (showVaultys) selectPassword()
        else if (showPasswordSwitch) selectVaultys()
    }

    Rectangle {
        anchors.fill: parent
        color: root.backgroundColor
        visible: root.showVaultys
    }

    Timer {
        id: pointerThrottle
        interval: 400
    }

    MouseArea {
        anchors.fill: parent
        visible: root.showVaultys
        acceptedButtons: Qt.NoButton
        hoverEnabled: true
        cursorShape: Qt.ArrowCursor

        onPositionChanged: {
            if (!pointerThrottle.running) {
                pointerThrottle.start()
                root.pointerMoved()
            }
        }
    }

    Item {
        anchors.top: parent.top
        anchors.topMargin: 18
        anchors.bottom: panelSwitch.top
        anchors.bottomMargin: 10
        anchors.left: parent.left
        anchors.right: parent.right

        VaultysInline {
            anchors.centerIn: parent
            width: implicitWidth
            height: implicitHeight
            listening: root.showVaultys && root.authenticationEnabled
            largeControls: true
            backgroundColor: root.backgroundColor
            foregroundColor: root.foregroundColor
            qrSize: Math.floor(Math.max(80, Math.min(560, parent.width - 36, parent.height - 190, root.height * 0.68)))
            onApproved: function(username, response) { root.approved(username, response) }
        }
    }

    Rectangle {
        id: panelSwitch
        anchors.horizontalCenter: parent.horizontalCenter
        anchors.bottom: parent.bottom
        anchors.bottomMargin: root.showVaultys ? 26 : Math.min(48, root.height * 0.075)
        width: Math.max(168, switchLabel.implicitWidth + 32)
        height: 44
        radius: 7
        visible: root.showVaultys || root.showPasswordSwitch
        enabled: root.authenticationEnabled
        color: Qt.tint(root.backgroundColor, Qt.rgba(root.foregroundColor.r, root.foregroundColor.g, root.foregroundColor.b, switchMouse.containsMouse ? 0.16 : 0.08))
        border.color: root.borderColor

        Accessible.role: Accessible.Button
        Accessible.name: switchLabel.text
        Accessible.onPressAction: root.switchPanel()

        Text {
            id: switchLabel
            anchors.centerIn: parent
            color: root.foregroundColor
            text: root.showVaultys ? "Use password" : "Use VaultysID"
            font.pixelSize: 16
        }

        MouseArea {
            id: switchMouse
            anchors.fill: parent
            cursorShape: Qt.PointingHandCursor
            hoverEnabled: true
            onEntered: root.pointerMoved()
            onClicked: root.switchPanel()
        }
    }

    Shortcut {
        sequence: "Escape"
        enabled: root.showVaultys && root.authenticationEnabled
        onActivated: root.selectPassword()
    }

    Shortcut {
        sequence: "Alt+V"
        enabled: root.showPasswordSwitch && root.authenticationEnabled
        onActivated: root.selectVaultys()
    }
}
