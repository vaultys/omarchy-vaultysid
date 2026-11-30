import QtQuick

Item {
    id: root
    property bool listening: false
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
                if (frame !== (data.frame || "")) frame = data.frame || ""
                message = data.state === "failed" ? "QR connection unavailable"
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
        generation++
        handedOff = false
        handoffTimer.stop()
        frame = ""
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
            text: root.message
            color: "white"
            style: Text.Outline
            styleColor: "#101014"
            font.pixelSize: root.largeControls ? 19 : 14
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
            color: "#23242d"
            radius: 4
            width: modeLabel.implicitWidth + (root.largeControls ? 32 : 20)
            height: root.largeControls ? 42 : 27
            visible: !root.handedOff
            Text {
                id: modeLabel
                anchors.centerIn: parent
                color: "white"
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
    }
}
