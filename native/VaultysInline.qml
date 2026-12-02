import QtQuick

Item {
    id: root
    property bool listening: false
    property color backgroundColor: systemColors.window
    property color foregroundColor: systemColors.windowText
    SystemPalette { id: systemColors; colorGroup: SystemPalette.Active }
    property int qrSize: 190
    property bool largeControls: false
    property string frame: ""
    property string selectedMode: ""
    property string queuedMode: ""
    property string message: ""
    property bool busy: false
    property bool handedOff: false
    property bool available: true
    property int generation: 0
    property int approvals: 0
    property int requiredApprovals: 1
    property string screenId: ""
    signal approved(string username, string response)

    implicitWidth: Math.max(200, qrSize)
    implicitHeight: available ? column.implicitHeight : 0
    visible: available && listening

    VaultysScreenConfig { id: settings }

    function poll() {
        if (busy || !listening || handedOff) return
        busy = true
        let cycle = generation
        let request = new XMLHttpRequest()
        request.open("POST", "http://localhost:46731/native/screen")
        request.setRequestHeader("Authorization", "Bearer " + settings.key)
        request.setRequestHeader("Content-Type", "application/json")
        request.onreadystatechange = function() {
            if (request.readyState !== XMLHttpRequest.DONE) return
            busy = false
            if (!listening || cycle !== generation) return
            if (request.status !== 200) {
                frame = ""
                message = "VaultysID is unavailable"
                return
            }
            try {
                let data = JSON.parse(request.responseText)
                if (data.id) screenId = data.id
                available = data.state !== "unavailable"
                if (data.state === "approved" && /^V[0-9]{16}$/.test(data.response) &&
                        data.username === settings.username) {
                    handedOff = true
                    frame = ""
                    message = "Approval received"
                    // Release the UI if the native authenticator rejects the approval.
                    handoffTimer.restart()
                    root.approved(data.username, data.response)
                    return
                }
                selectedMode = data.mode || ""
                approvals = data.approvals || 0
                requiredApprovals = data.required || 1
                if (frame !== (data.frame || "")) frame = data.frame || ""
                message = data.state === "failed" ? (selectedMode === "ble" ? "Bluetooth unavailable or disconnected" : "QR connection unavailable")
                    : data.duplicate ? "Already approved — use a different VaultysID"
                    : selectedMode === "ble" && data.bleState === "verified" ? "Bluetooth signature verified"
                    : selectedMode === "ble" && data.bleState === "connected" ? "Bluetooth connected — approve on your phone"
                    : selectedMode === "ble" ? "Scan with VaultysID to connect over Bluetooth"
                    : selectedMode === "airgap" && data.airgapStage === "verified" ? "Signature verified — finishing connection…"
                    : selectedMode === "airgap" && data.cameraReady === false ? "Waiting for webcam — reconnecting…"
                    : selectedMode === "airgap" && data.airgapStage === "waiting-signature" ? "Waiting for signed reply — face your phone’s QR toward the webcam"
                    : selectedMode === "airgap" && data.framesRead > 0 ? "Exchanging animated QR codes…"
                    : selectedMode === "airgap" && frame ? "Face your phone’s QR code toward this computer’s webcam"
                    : frame ? "Scan with VaultysID" : "Starting VaultysID…"
            } catch (error) {
                frame = ""
                message = "VaultysID is unavailable"
            }
        }
        request.send(JSON.stringify({purpose: settings.purpose, mode: queuedMode}))
        queuedMode = ""
    }

    onListeningChanged: {
        if (!listening && !handedOff && screenId.length > 0) {
            let request = new XMLHttpRequest()
            request.open("POST", "http://localhost:46731/native/cancel")
            request.setRequestHeader("Authorization", "Bearer " + settings.key)
            request.setRequestHeader("Content-Type", "application/json")
            request.send(JSON.stringify({purpose: settings.purpose, screen: screenId}))
        }
        generation++
        handedOff = false
        handoffTimer.stop()
        frame = ""
        approvals = 0
        screenId = ""
        if (listening) poll()
    }
    Timer { interval: 230; repeat: true; running: root.listening; onTriggered: root.poll() }
    Timer { id: handoffTimer; interval: 6500
        onTriggered: {
            root.handedOff = false
            root.queuedMode = root.selectedMode || "peerjs"
            root.poll()
        }
    }

    Column {
        id: column
        anchors.horizontalCenter: parent.horizontalCenter
        spacing: root.largeControls ? 12 : 4

        Text {
            anchors.horizontalCenter: parent.horizontalCenter
            width: root.width
            horizontalAlignment: Text.AlignHCenter
            wrapMode: Text.Wrap
            text: root.message
            color: root.foregroundColor
            style: Text.Outline
            styleColor: root.backgroundColor
            font.pixelSize: root.largeControls ? 19 : 14
        }
        Text {
            anchors.horizontalCenter: parent.horizontalCenter
            visible: root.requiredApprovals > 1
            text: root.approvals + " of " + root.requiredApprovals + " approvals · each VaultysID counts once"
            color: root.foregroundColor
            font.pixelSize: root.largeControls ? 15 : 12
        }
        Image {
            anchors.horizontalCenter: parent.horizontalCenter
            source: root.frame
            visible: root.frame.length > 0
            width: root.qrSize
            height: width
            fillMode: Image.PreserveAspectFit
            cache: false
            retainWhileLoading: true
            smooth: false
        }
        Rectangle {
            anchors.horizontalCenter: parent.horizontalCenter
            color: Qt.tint(root.backgroundColor, Qt.rgba(root.foregroundColor.r, root.foregroundColor.g, root.foregroundColor.b, 0.08))
            radius: 4
            width: modeLabel.implicitWidth + (root.largeControls ? 32 : 20)
            height: root.largeControls ? 42 : 27
            visible: !root.handedOff
            Text {
                id: modeLabel
                anchors.centerIn: parent
                color: root.foregroundColor
                font.pixelSize: root.largeControls ? 15 : 12
                text: root.selectedMode === "airgap" ? "Use PeerJS" : "Use offline QR"
            }
            MouseArea {
                anchors.fill: parent
                onClicked: {
                    root.queuedMode = root.selectedMode === "airgap" ? "peerjs" : "airgap"
                    root.frame = ""
                    root.poll()
                }
            }
        }
        Rectangle {
            anchors.horizontalCenter: parent.horizontalCenter
            color: Qt.tint(root.backgroundColor, Qt.rgba(root.foregroundColor.r, root.foregroundColor.g, root.foregroundColor.b, 0.08))
            radius: 4
            width: bluetoothLabel.implicitWidth + (root.largeControls ? 32 : 20)
            height: root.largeControls ? 42 : 27
            visible: !root.handedOff
            Accessible.role: Accessible.Button
            Accessible.name: bluetoothLabel.text
            Text {
                id: bluetoothLabel
                anchors.centerIn: parent
                color: root.foregroundColor
                font.pixelSize: root.largeControls ? 15 : 12
                text: root.selectedMode === "ble" ? "Use PeerJS" : "Use Bluetooth"
            }
            MouseArea {
                anchors.fill: parent
                cursorShape: Qt.PointingHandCursor
                onClicked: {
                    root.queuedMode = root.selectedMode === "ble" ? "peerjs" : "ble"
                    root.frame = ""
                    root.poll()
                }
            }
        }
    }
}
