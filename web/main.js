import QRCode from "qrcode";
import { crypto } from "@vaultys/id";
import { AirgapChannel, QrCodeDisplay, QrScannerCamera } from "@vaultys/wallet-auth/airgap";
import { openPeerRelay } from "@vaultys/wallet-auth/peerjs";
import "./style.css";
import { exchangeAirgapProof } from "./airgap-exchange.mjs";

const [key, profile] = location.hash.slice(1).split(".");
if (key) history.replaceState(null, "", "/");
const $ = id => document.getElementById(id);
const status = $("status");
const options = $("options");
const exchange = $("exchange");
const qr = $("qr");
const video = $("camera");
const cancel = $("cancel");
const approval = $("approval");
let current;
let expiry;
let enrollmentPoll;
let enrolled = false;
let approvalSession;
let framesRead = 0;
let airgapStage = "";

async function api(path, data = {}, signal) {
  const result = await fetch("/api/" + path, {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify(data),
    signal,
  });
  const value = await result.json();
  if (!result.ok) throw new Error(value.error);
  return value;
}

function pause(signal) {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", abort);
      resolve();
    }, 450);
    signal.addEventListener("abort", abort, { once: true });
  });
}

async function online(attempt, controller) {
  const { signal } = controller;
  status.textContent = "Connecting to PeerJS…";
  let disconnected;
  let disconnectTime;
  await openPeerRelay(attempt.peer, signal, error => {
    disconnected = error;
    disconnectTime = Date.now();
  });
  await QRCode.toCanvas(qr, attempt.url, { width: 640, margin: 4, errorCorrectionLevel: "M" });
  qr.removeAttribute("style");
  exchange.hidden = false;
  status.textContent = "Scan this QR code in VaultysID and approve the request.";
  while (true) {
    const { state } = await api("status", { id: attempt.id }, signal);
    if (state === "verified") return;
    if (!["waiting", "exchanging"].includes(state)) throw new Error("Approval was refused or expired.");
    // The wallet can disconnect immediately after sending its final proof.
    if (disconnected && Date.now() - disconnectTime > 1800) throw new Error("PeerJS disconnected. Try again or use offline QR.");
    await pause(signal);
  }
}

async function offline(attempt, signal) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error("This browser cannot access the camera.");
  exchange.hidden = video.hidden = false;
  status.textContent = "Scan in the VaultysID app. Then aim the two cameras at each other’s screens.";
  const camera = new QrScannerCamera(video, { preferredCamera: "user" });
  const channel = new AirgapChannel({
    camera,
    display: new QrCodeDisplay(qr, { margin: 4 }),
    invitation: link => {
      const invitation = new URL(attempt.invitation);
      invitation.searchParams.set("key", new URL(link).searchParams.get("key"));
      return invitation.href;
    },
    frameInterval: profile === "runner" ? 500 : 200,
    onProgress: ({ status: phase, stats }) => {
      framesRead = stats.framesRead;
      if (phase === "connected") status.textContent = "Exchanging animated QR codes. Keep both screens in view.";
    },
  });
  const abort = () => { void channel.abort(); };
  signal.addEventListener("abort", abort, { once: true });
  try {
    signal.throwIfAborted();
    try {
      await channel.start();
    } catch {
      signal.throwIfAborted();
      throw new Error("Could not start the webcam. Check camera access or use PeerJS.");
    }
    await exchangeAirgapProof(channel, async frame => {
      const result = await api("airgap", { id: attempt.id, frame: frame.toString("base64") }, signal);
      return { verified: result.verified, reply: result.reply && crypto.Buffer.from(result.reply, "base64") };
    }, signal, stage => { airgapStage = stage; });
  } finally {
    signal.removeEventListener("abort", abort);
    await channel.abort();
    camera.stop();
  }
}

async function bluetooth(attempt, signal) {
  video.hidden = true;
  await QRCode.toCanvas(qr, attempt.invitation, { width: 640, margin: 4, errorCorrectionLevel: "M" });
  qr.removeAttribute("style");
  exchange.hidden = false;
  while (true) {
    signal.throwIfAborted();
    const result = await api("status", { id: attempt.id }, signal);
    if (result.state === "verified") return;
    if (result.state !== "waiting") throw new Error("Bluetooth approval failed or disconnected. Start again or choose another connection.");
    status.textContent = result.transport === "connected"
      ? "Bluetooth connected. Approve on your phone."
      : "Scan this QR with the native VaultysID app to connect over Bluetooth.";
    await pause(signal);
  }
}

function resetApproval(message) {
  clearTimeout(expiry);
  clearInterval(enrollmentPoll);
  approval.hidden = cancel.hidden = true;
  $("approval-code").textContent = "";
  options.hidden = false;
  status.textContent = message;
}

function showEnrollmentState(value) {
  enrolled = value;
  $("purpose").hidden = !value;
  $("heading").textContent = value ? "Approve Omarchy access" : "Enroll your VaultysID";
  resetApproval(value ? "Choose how to connect your phone." : "Connect and approve with the VaultysID you want to use on this account.");
}

async function start(mode) {
  if (current) return;
  const controller = new AbortController();
  const { signal } = controller;
  current = controller;
  options.hidden = true;
  cancel.hidden = false;
  status.textContent = "Starting approval…";
  const purpose = enrolled ? document.querySelector('[name="purpose"]:checked').value : "enroll";
  let timeout;
  let attempt;
  try {
    attempt = await api("start", { mode, purpose, session: approvalSession }, signal);
    timeout = setTimeout(() => controller.abort(new Error("Approval expired. Start again.")), attempt.ttl);
    if (mode === "peerjs") await online(attempt, controller);
    else if (mode === "ble") await bluetooth(attempt, signal);
    else await offline(attempt, signal);
    const result = await api("finish", { id: attempt.id }, signal);
    if (result.pending) {
      approvalSession = result.session;
      resetApproval(`${result.approvals} of ${result.required} approvals. ${result.duplicate ? "This VaultysID already approved." : "Approval recorded."} Connect another allowed VaultysID.`);
      cancel.hidden = false;
      cancel.textContent = "Clear approvals";
      return;
    }
    approvalSession = undefined;
    const { code, did, seconds } = result;
    $("approval-code").textContent = code;
    $("enroll-did").textContent = did || "";
    $("enroll-did").hidden = $("enroll-instructions").hidden = !did;
    $("access-instructions").hidden = Boolean(did);
    approval.hidden = false;
    if (did) {
      enrollmentPoll = setInterval(async () => {
        try {
          const result = await api("info", {}, AbortSignal.timeout(2000));
          if (result.enrolled) showEnrollmentState(true);
        } catch {
          // The broker restarts after the administrator confirms enrollment.
        }
      }, 2200);
    }
    cancel.textContent = "Clear approval";
    status.textContent = `${did ? "Identity verified. Confirm enrollment on your desktop." : "Approved."} This code expires in ${seconds} seconds and can be used once.`;
    expiry = setTimeout(() => resetApproval("The code expired. Start again."), seconds * 1000);
  } catch (error) {
    if (attempt) await api("cancel", { id: attempt.id }).catch(() => {});
    approvalSession = undefined;
    resetApproval(signal.aborted ? signal.reason.message : (error.message || "Approval failed."));
  } finally {
    clearTimeout(timeout);
    controller.abort();
    current = undefined;
    exchange.hidden = video.hidden = true;
    qr.getContext("2d").clearRect(0, 0, qr.width, qr.height);
  }
}

cancel.onclick = async () => {
  if (current) {
    current.abort(new Error("Approval cancelled."));
  } else {
    cancel.disabled = true;
    try {
      await api("clear");
      approvalSession = undefined;
      resetApproval("Approval cleared.");
    } catch {
      status.textContent = "Could not clear approval. The code will expire automatically.";
    } finally {
      cancel.disabled = false;
      cancel.textContent = "Cancel";
    }
  }
};
for (const button of document.querySelectorAll("[data-mode]")) {
  button.onclick = () => {
    cancel.textContent = "Cancel";
    void start(button.dataset.mode);
  };
}
async function runNative() {
  while (true) {
    let job;
    try {
      job = await api("native/work", {}, AbortSignal.timeout(2500));
    } catch {}
    if (!job?.id) {
      await new Promise(resolve => setTimeout(resolve, 350));
      continue;
    }
    const controller = new AbortController();
    framesRead = 0;
    airgapStage = "";
    let timer;
    let expires;
    let attempt;
    try {
      attempt = await api("start", { mode: job.mode, purpose: job.purpose, screen: job.id }, controller.signal);
      expires = setTimeout(() => controller.abort(), attempt.ttl);
      let frame = "";
      let publishing = false;
      timer = setInterval(async () => {
        if (publishing || controller.signal.aborted) return;
        publishing = true;
        try {
          const waiting = await api("native/work", {}, AbortSignal.timeout(1800));
          if (waiting.id !== job.id) {
            controller.abort();
            return;
          }
          if (exchange.hidden) return;
          const image = qr.toDataURL();
          // Also publish camera progress when the invitation itself is unchanged.
          if (image !== frame || job.mode === "airgap") {
            await api("native/report", {
              screen: job.id, frame: image !== frame ? image : undefined, invitation: attempt.url || attempt.invitation,
              cameraReady: job.mode === "airgap" ? video.readyState >= 2 && !video.paused : undefined,
              framesRead: job.mode === "airgap" ? framesRead : undefined,
              airgapStage: job.mode === "airgap" ? airgapStage : undefined,
            }, AbortSignal.timeout(1800));
            frame = image;
          }
        } catch {
          controller.abort();
        } finally {
          publishing = false;
        }
      }, 190);
      if (job.mode === "peerjs") await online(attempt, controller);
      else if (job.mode === "ble") await bluetooth(attempt, controller.signal);
      else await offline(attempt, controller.signal);
      await api("finish", { id: attempt.id }, controller.signal);
    } catch {
      await api("native/report", { screen: job.id, failed: true }, AbortSignal.timeout(1800)).catch(() => {});
    } finally {
      clearInterval(timer);
      clearTimeout(expires);
      controller.abort();
      if (attempt) await api("cancel", { id: attempt.id }, AbortSignal.timeout(1800)).catch(() => {});
      exchange.hidden = video.hidden = true;
      qr.getContext("2d").clearRect(0, 0, qr.width, qr.height);
    }
  }
}

try {
  if (!/^[0-9a-f]{64}$/.test(key)) throw new Error("Open the dedicated VaultysID approval console.");
  if (profile === "runner") await runNative();
  const { username, machineName, enrolled: configured } = await api("info");
  $("machine").textContent = "VaultysID · " + machineName;
  $("account").textContent = "Linux account " + username;
  showEnrollmentState(configured);
} catch (error) {
  status.textContent = error.message;
}
