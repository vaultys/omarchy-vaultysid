import { randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { chmod, readFile, writeFile } from "node:fs/promises";
import { createServer as httpServer } from "node:http";
import { connect, createServer as unixServer } from "node:net";
import { join } from "node:path";
import { hostname } from "node:os";
import { pathToFileURL } from "node:url";
import { CryptoChannel, VaultysId } from "@vaultys/id";
import { BleChannel } from "./ble-transport.mjs";
import { addAppIdentity, WalletExchange } from "@vaultys/wallet-auth";
import { WalletAuthServer } from "@vaultys/wallet-auth/server";

const DID = /^did:vaultys:[0-9a-f]{40}$/;
const TOKEN = /^V[0-9]{16}$/;
const USER = /^[a-z_][a-z0-9_-]{0,31}$/;
const PURPOSES = { sddm: "login", "omarchy-login": "login", "omarchy-lock-password": "unlock" };
const CODE_LIFETIME_MS = 90_000;
const ENROLLMENT_LIFETIME_MS = 300_000;
const ENROLLMENT_TOKEN = /^E[0-9]{16}$/;
const RUN_DIR = "/run/vaultys-omarchy";
const assetTypes = { html: "text/html", js: "text/javascript", css: "text/css" };

export function canonicalDid(value) {
  const input = value.trim().toLowerCase();
  const did = input.startsWith("did:") ? input : `did:vaultys:${input.replace(/\s/g, "")}`;
  if (!DID.test(did)) throw new Error("Enter the full VaultysID DID or all 10 fingerprint groups");
  return did;
}

async function body(request, max = 256_000) {
  let length = 0;
  const chunks = [];
  for await (const chunk of request) {
    length += chunk.length;
    if (length > max) throw new Error("Request too large");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function send(response, status, value, type = "application/json") {
  response.setHeader("Content-Type", type + "; charset=utf-8");
  response.writeHead(status);
  response.end(type === "application/json" ? JSON.stringify(value) : value);
}

const nonce = () => randomBytes(32).toString("hex");
const makeCode = (prefix) => prefix + randomInt(100_000_000).toString().padStart(8, "0")
  + randomInt(100_000_000).toString().padStart(8, "0");
const now = () => performance.now();

export function createBroker({ identity, username, expectedDid = null, allowedIds, approvalThreshold = 1, key, webDir, peerHost, nativeKeys,
  bleFactory = options => new BleChannel({ ...options, cipher: CryptoChannel }),
  origin = "http://localhost:46731", machineName = hostname().replace(/[^a-zA-Z0-9.-]/g, "").slice(0, 24),
}) {
  if (!USER.test(username) || ["root", "vaultys-qr", "vaultys-broker"].includes(username)) throw new Error("Invalid local account");
  if ((expectedDid !== null && !DID.test(expectedDid)) || !/^[0-9a-f]{64}$/.test(key)) throw new Error("Invalid enrollment or kiosk key");
  const ids = allowedIds === undefined ? (expectedDid ? [expectedDid] : [])
    : Array.isArray(allowedIds) ? allowedIds.map(entry => typeof entry === "string" ? entry : entry?.did) : null;
  if (!ids || ids.some(did => typeof did !== "string" || !DID.test(did)) || new Set(ids).size !== ids.length ||
      !Number.isSafeInteger(approvalThreshold) || approvalThreshold < 1 || approvalThreshold > Math.max(1, ids.length)) {
    throw new Error("Invalid allowed identities or approval threshold");
  }
  const allowed = new Set(ids);
  const enrolled = allowed.size > 0;
  const app = identity.toVersion(1);
  const actions = { login: "Sign in", unlock: "Unlock", enroll: "Enroll VaultysID" };
  const label = (purpose) => `Omarchy ${machineName} · ${actions[purpose]} · ${username}`;
  const peers = Object.fromEntries(Object.keys(actions).map(purpose => [purpose, new WalletAuthServer({
    origin, allowLocalhost: true, identity: app, name: label(purpose), peerHost, maxAttempts: 1,
  })]));
  const host = new URL(origin).host;
  const relayHost = peerHost ?? "0.peerjs.com";
  let attempt;
  let grant;
  let enrollment;
  let screen;
  let approvalSession;
  let enrollmentUntil = 0;
  const canEnroll = () => !enrolled || now() < enrollmentUntil;
  const available = purpose => purpose === "enroll" ? canEnroll() : enrolled && now() >= enrollmentUntil;
  const progress = session => ({ approvals: session.approvals.size, required: approvalThreshold });
  function acceptWallet(current, wallet) {
    if (current.purpose !== "enroll" && !allowed.has(wallet.did)) throw new Error("Wallet is not allowed");
    current.wallet = wallet;
  }
  const modes = ["peerjs", "airgap", "ble"];
  let bleClosing = Promise.resolve();

  function clearAttempt() {
    if (attempt?.ble) {
      clearTimeout(attempt.bleTimer);
      const attemptBle = attempt.ble;
      const closing = Promise.resolve().then(() => attemptBle.close()).catch(() => {});
      bleClosing = Promise.all([bleClosing, closing]).then(() => {});
    }
    if (attempt?.peer) peers[attempt.purpose].cancel(attempt.peer.id, attempt.id);
    attempt = undefined;
  }
  function activeAttempt() {
    if (attempt && (now() >= attempt.deadline || (attempt.screen && activeScreen() !== attempt.screen))) clearAttempt();
    return attempt;
  }
  function issueCode(current) {
    if (activeAttempt() !== current) throw new Error("Approval expired");
    return grant = { code: makeCode("V"), purpose: current.purpose, deadline: now() + (current.screen ? 8_000 : CODE_LIFETIME_MS) };
  }
  function activeScreen() {
    if (screen && (now() > screen.deadline || now() - screen.seen > 8_000)) screen = undefined;
    return screen;
  }

  async function pollScreen(request, response) {
    const { purpose, mode } = JSON.parse(await body(request, 4096));
    if (!nativeKeys || !Object.hasOwn(actions, purpose) ||
        request.headers.authorization !== `Bearer ${nativeKeys[purpose]}`) {
      return send(response, 403, { error: "Screen authorization required" });
    }
    if (!available(purpose)) return send(response, 200, { state: "unavailable" });
    if (mode && !modes.includes(mode)) return send(response, 400, { error: "Unknown approval mode" });
    let entry = activeScreen();
    if (entry?.state === "approved" && !entry.result) entry = undefined;
    if (!entry || entry.purpose !== purpose || (mode && (mode !== entry.mode || entry.state === "failed"))) {
      entry = screen = { id: nonce(), purpose, mode: mode || "peerjs", state: "waiting",
        deadline: now() + 300_000, seen: now(), approvals: new Set() };
    }
    entry.seen = now();
    if (entry.result) {
      const result = entry.result;
      entry.result = undefined;
      return send(response, 200, { state: "approved", ...result });
    }
    return send(response, 200, {
      state: entry.state, id: entry.id, mode: entry.mode,
      // Keep the frame in the poll response: a second image request can arrive
      // after the animation has already evicted that frame from the short cache.
      frame: entry.frame ? `data:image/png;base64,${entry.frame.png.toString("base64")}` : "",
      cameraReady: entry.cameraReady, framesRead: entry.framesRead,
      airgapStage: entry.airgapStage, bleState: entry.bleState,
      invitation: purpose === "enroll" ? entry.invitation : undefined,
      ...(purpose !== "enroll" ? { ...progress(entry), duplicate: Boolean(entry.duplicate) } : {}),
    });
  }

  function redeem(request) {
    const purpose = typeof request?.service === "string" && Object.hasOwn(PURPOSES, request.service)
      ? PURPOSES[request.service] : undefined;
    if (!grant || !purpose || request.user !== username || grant.purpose !== purpose ||
      typeof request.code !== "string" || !TOKEN.test(request.code)) return false;
    if (now() >= grant.deadline) {
      grant = undefined;
      return false;
    }
    if (!timingSafeEqual(Buffer.from(request.code), Buffer.from(grant.code))) return false;
    grant = undefined;
    return true;
  }

  function lineServer(respond) {
    const server = unixServer(socket => {
      socket.setTimeout(1500, () => socket.destroy());
      const deadline = setTimeout(() => socket.destroy(), 2000);
      socket.on("close", () => clearTimeout(deadline));
      socket.on("error", () => socket.destroy());
      let line = "";
      socket.on("data", chunk => {
        line += chunk.toString("ascii");
        if (line.length > 256) return socket.destroy();
        const newline = line.indexOf("\n");
        if (newline < 0) return;
        let reply = "NO";
        try { if (newline === line.length - 1) reply = respond(line.slice(0, -1)); } catch {}
        socket.removeAllListeners("data");
        socket.end(reply + "\n");
      });
    });
    server.maxConnections = 32;
    return server;
  }
  const pam = lineServer(line => redeem(JSON.parse(line)) ? "OK" : "NO");
  const admin = lineServer(code => {
    if (code === "begin-enrollment" || code === "end-enrollment") {
      enrollmentUntil = code === "begin-enrollment" ? now() + ENROLLMENT_LIFETIME_MS : 0;
      clearAttempt();
      screen = grant = enrollment = approvalSession = undefined;
      return "OK";
    }
    if (!canEnroll() || !enrollment || now() >= enrollment.deadline || !ENROLLMENT_TOKEN.test(code) ||
        !timingSafeEqual(Buffer.from(code), Buffer.from(enrollment.code))) return "NO";
    const { did } = enrollment;
    enrollment = undefined;
    return did;
  });

  const http = httpServer({ requestTimeout: 5000, headersTimeout: 5000 }, async (request, response) => {
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("Referrer-Policy", "no-referrer");
    response.setHeader("Permissions-Policy", "camera=(self), microphone=()");
    response.setHeader("Content-Security-Policy",
      `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; media-src 'self' blob:; worker-src 'self' blob:; connect-src 'self' https://${relayHost} wss://${relayHost}; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`);
    try {
      if (request.headers.host !== host) return send(response, 403, { error: "Local connection required" });
      const path = new URL(request.url, origin).pathname;
      if (request.method === "GET") {
        const framePath = /^\/native\/frame\/([a-f0-9]{64})$/.exec(path);
        if (framePath) {
          const entry = activeScreen();
          const frame = [entry?.frame, entry?.previousFrame].find(candidate => candidate?.id === framePath[1]);
          if (!frame) return send(response, 404, { error: "QR frame expired" });
          response.writeHead(200, { "Content-Type": "image/png" });
          return response.end(frame.png);
        }
        const asset = path === "/" ? "index.html" : /^\/assets\/[\w.-]+$/.test(path) ? path.slice(1) : null;
        const type = asset && assetTypes[asset.split(".").at(-1)];
        if (!type) return send(response, 404, { error: "Page unavailable" });
        return send(response, 200, await readFile(join(webDir, asset)), type);
      }
      if (request.method === "POST" && path === "/native/screen") return await pollScreen(request, response);
      if (request.method === "POST" && path === "/native/cancel") {
        const { purpose, screen: id } = JSON.parse(await body(request, 4096));
        if (!nativeKeys || !Object.hasOwn(actions, purpose) ||
            request.headers.authorization !== `Bearer ${nativeKeys[purpose]}`) {
          return send(response, 403, { error: "Screen authorization required" });
        }
        const entry = activeScreen();
        if (entry?.id === id && entry.purpose === purpose) {
          if (attempt?.screen === entry) clearAttempt();
          screen = grant = undefined;
        }
        return send(response, 200, {});
      }
      if (request.method !== "POST" || request.headers.origin !== origin) {
        return send(response, 403, { error: "Local browser required" });
      }
      const relay = /^\/api\/auth\/connect\/([a-f0-9]{64})$/.exec(path);
      if (relay) {
        const frame = await body(request);
        const current = activeAttempt();
        if (current?.peer?.peer?.endpoint !== path) return send(response, 404, "");
        return send(response, 200, await peers[current.purpose].walletFrame(relay[1], frame), "text/plain");
      }
      if (request.headers.authorization !== `Bearer ${key}`) return send(response, 403, { error: "Open the VaultysID approval console" });
      const data = JSON.parse(await body(request));
      if (path === "/api/info") return send(response, 200, { username, machineName, enrolled, required: approvalThreshold, allowedCount: allowed.size });
      if (path === "/api/native/work") {
        const entry = activeScreen();
        return send(response, 200, entry && ["waiting", "running"].includes(entry.state)
          ? { id: entry.id, purpose: entry.purpose, mode: entry.mode } : {});
      }
      if (path === "/api/native/report") {
        const entry = activeScreen();
        if (!entry || data.screen !== entry.id) return send(response, 409, {});
        if (entry.state === "approved") return send(response, 200, {});
        if (data.failed) {
          entry.state = "failed";
          entry.frame = entry.previousFrame = undefined;
        } else {
          if (typeof data.cameraReady === "boolean") entry.cameraReady = data.cameraReady;
          if (Number.isSafeInteger(data.framesRead) && data.framesRead >= 0) entry.framesRead = data.framesRead;
          if (["receiving-request", "waiting-signature", "verified"].includes(data.airgapStage)) entry.airgapStage = data.airgapStage;
          if (typeof data.frame === "string" && /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(data.frame)) {
            const png = Buffer.from(data.frame.slice(22), "base64");
            if (png.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") throw new Error("Invalid QR frame");
            entry.previousFrame = entry.frame;
            entry.frame = { id: nonce(), png };
          }
          if (entry.purpose === "enroll" && typeof data.invitation === "string") entry.invitation = data.invitation;
        }
        return send(response, 200, {});
      }
      if (path === "/api/start") {
        if (!modes.includes(data.mode) || !Object.hasOwn(actions, data.purpose)) throw new Error("Unknown approval mode");
        if (!available(data.purpose)) return send(response, 409, { error: "This action is unavailable in the current enrollment state." });
        const entry = activeScreen();
        if (nativeKeys && (!entry || data.screen !== entry.id || data.purpose !== entry.purpose || data.mode !== entry.mode ||
            !["waiting", "running"].includes(entry.state))) return send(response, 409, {});
        clearAttempt();
        grant = enrollment = undefined;
        const { mode, purpose } = data;
        const ttl = mode === "peerjs" ? 120_000 : 300_000;
        let session;
        if (purpose !== "enroll") {
          if (nativeKeys) session = entry;
          else if (data.session) {
            if (!approvalSession || data.session !== approvalSession.id || approvalSession.purpose !== purpose ||
                now() >= approvalSession.deadline) return send(response, 409, { error: "Approval session expired" });
            session = approvalSession;
          } else {
            session = approvalSession = { id: nonce(), purpose, approvals: new Set(), deadline: now() + 300_000 };
          }
        }
        const current = { id: nonce(), purpose, mode, deadline: Math.min(now() + ttl, session?.deadline ?? Infinity), session };
        if (nativeKeys) { current.screen = entry; entry.state = "running"; }
        attempt = current;
        const expected = purpose !== "enroll" && allowed.size === 1 ? ids[0] : undefined;
        if (mode === "peerjs") {
          const peer = await peers[purpose].start({ mode, browserSession: current.id, expectedDid: expected });
          if (attempt !== current) {
            peers[purpose].cancel(peer.id, current.id);
            throw new Error("Approval superseded");
          }
          current.peer = peer;
          return send(response, 200, { id: current.id, ttl, url: peer.url, peer: peer.peer });
        }
        current.exchange = new WalletExchange(app, ttl, expected);
        if (mode === "ble") {
          const bluetoothKey = nonce();
          current.ble = bleFactory({ key: bluetoothKey, onState: state => {
            current.bleState = state;
            if (current.screen) current.screen.bleState = state;
          } });
          current.bleTimer = setTimeout(() => { if (attempt === current) clearAttempt(); }, Math.max(0, current.deadline - now()));
          current.bleTimer.unref?.();
          try {
            await bleClosing;
            if (activeAttempt() !== current) throw new Error("Bluetooth approval cancelled");
            await current.ble.start();
            if (activeAttempt() !== current) throw new Error("Bluetooth approval cancelled");
          } catch (error) {
            if (attempt === current) clearAttempt();
            throw error;
          }
          // The radio moves encrypted messages; only this verifier can approve a DID.
          current.bleTask = (async () => {
            try {
              for (let step = 0; step < 2; step++) {
                const frame = await current.ble.receive();
                if (activeAttempt() !== current) throw new Error("Bluetooth approval expired");
                const result = await current.exchange.advance(frame);
                if (activeAttempt() !== current) throw new Error("Bluetooth approval expired");
                if (result.wallet) {
                  acceptWallet(current, result.wallet);
                  current.bleState = "verified";
                  if (current.screen) current.screen.bleState = "verified";
                  return;
                }
                await current.ble.send(result.reply);
              }
              throw new Error("Bluetooth approval incomplete");
            } catch {
              current.bleError = true;
              current.bleState = "failed";
              if (attempt === current && current.screen) current.screen.bleState = "failed";
            } finally {
              // Keep registration cleanup serialized with the next BLE attempt.
              const closing = current.ble.close().catch(() => {});
              bleClosing = Promise.all([bleClosing, closing]).then(() => {});
              await closing;
            }
          })();
          const invitation = addAppIdentity(`vaultys://ble?key=${bluetoothKey}`, app, label(purpose));
          return send(response, 200, { id: current.id, ttl, invitation });
        }
        const invitation = addAppIdentity("vaultys://airgap", app, label(purpose));
        return send(response, 200, { id: current.id, ttl, invitation });
      }
      if (path === "/api/clear") {
        clearAttempt();
        grant = enrollment = approvalSession = undefined;
        screen = undefined;
        return send(response, 200, {});
      }
      if (path === "/api/cancel") {
        if (attempt?.id === data.id) {
          if (attempt.session === approvalSession) approvalSession = undefined;
          clearAttempt();
        }
        return send(response, 200, {});
      }
      const current = activeAttempt();
      if (!current || current.id !== data.id) return send(response, 409, { error: "Approval expired" });
      if (path === "/api/status" && current.ble) {
        return send(response, 200, { state: current.wallet ? "verified" : current.bleError ? "refused" : "waiting", transport: current.bleState });
      }
      if (path === "/api/status" && current.peer) {
        if (current.wallet) return send(response, 200, { state: "verified" });
        const state = peers[current.purpose].status(current.peer.id, current.id);
        if (state !== "verified") return send(response, 200, { state });
        const wallet = peers[current.purpose].consume(current.peer.id, current.id);
        if (!wallet) throw new Error("Approval expired");
        acceptWallet(current, wallet);
        return send(response, 200, { state });
      }
      if (path === "/api/airgap" && current.mode === "airgap" && current.exchange && !current.busy && !current.wallet) {
        if (typeof data.frame !== "string" || !/^[A-Za-z0-9+/]+={0,2}$/.test(data.frame)) throw new Error("Invalid wallet message");
        current.busy = true;
        try {
          const result = await current.exchange.advance(Buffer.from(data.frame, "base64"));
          if (activeAttempt() !== current) throw new Error("Approval expired");
          if (result.wallet) acceptWallet(current, result.wallet);
          return send(response, 200, { reply: result.reply && Buffer.from(result.reply).toString("base64"), verified: Boolean(current.wallet) });
        } catch (error) {
          if (attempt === current) clearAttempt();
          throw error;
        } finally {
          current.busy = false;
        }
      }
      if (path === "/api/finish" && current.wallet) {
        if (current.purpose === "enroll" && !canEnroll()) throw new Error("Enrollment window expired");
        if (current.session) {
          const session = current.session;
          const duplicate = session.approvals.has(current.wallet.did);
          session.approvals.add(current.wallet.did);
          if (session.approvals.size < approvalThreshold) {
            if (current.screen) {
              current.screen.state = "waiting";
              current.screen.duplicate = duplicate;
              current.screen.frame = current.screen.previousFrame = undefined;
            }
            clearAttempt();
            return send(response, 200, { pending: true, session: session.id, duplicate, ...progress(session) });
          }
        }
        if (current.screen) {
          const entry = current.screen;
          entry.result = current.purpose === "enroll" ? { did: current.wallet.did } : { response: issueCode(current).code, username };
          entry.state = "approved";
          entry.frame = entry.previousFrame = undefined;
          clearAttempt();
          return send(response, 200, {});
        }
        if (current.purpose === "enroll") {
          const { did } = current.wallet;
          if (!DID.test(did)) throw new Error("Invalid wallet DID");
          enrollment = { code: makeCode("E"), did, deadline: now() + ENROLLMENT_LIFETIME_MS };
          clearAttempt();
          return send(response, 200, { code: enrollment.code, did, seconds: ENROLLMENT_LIFETIME_MS / 1000 });
        }
        const { code } = issueCode(current);
        approvalSession = undefined;
        clearAttempt();
        return send(response, 200, { code, seconds: CODE_LIFETIME_MS / 1000 });
      }
      return send(response, 409, { error: "Approval is unavailable" });
    } catch {
      if (!response.headersSent) return send(response, 400, { error: "VaultysID could not complete the request. Check the enrolled identity and try again." });
      response.destroy();
    }
  });
  http.setTimeout(5000, socket => socket.destroy());
  http.maxConnections = 32;
  return { http, pam, admin };
}

async function main() {
  const [command, input] = process.argv.slice(2);
  if (command === "did") {
    console.log(canonicalDid(input ?? ""));
    return;
  }
  if (["begin-enrollment", "end-enrollment"].includes(command)) {
    if (process.getuid?.() !== 0) throw new Error("Run enrollment management as root");
    const socket = connect(join(RUN_DIR, "enroll.sock"));
    socket.setTimeout(2000, () => socket.destroy(new Error("Enrollment broker timed out")));
    socket.end(command + "\n");
    let result = "";
    for await (const chunk of socket) result += chunk.toString("ascii");
    if (result.trim() !== "OK") throw new Error("Enrollment management refused");
    return;
  }
  if (command === "approve-enrollment") {
    if (process.getuid?.() !== 0) throw new Error("Run enrollment confirmation as root");
    let code = "";
    for await (const chunk of process.stdin) {
      code += chunk.toString("ascii");
      if (code.length > 18) throw new Error("Invalid enrollment code");
    }
    code = code.trim();
    if (!ENROLLMENT_TOKEN.test(code)) throw new Error("Invalid enrollment code");
    const socket = connect(join(RUN_DIR, "enroll.sock"));
    socket.setTimeout(2000, () => socket.destroy(new Error("Enrollment broker timed out")));
    socket.end(code + "\n");
    let response = "";
    for await (const chunk of socket) response += chunk.toString("ascii");
    const did = response.trim();
    if (!DID.test(did)) throw new Error("Enrollment code refused or expired. Start again on VT8.");
    console.log(did);
    return;
  }
  if (command !== "serve") throw new Error("Expected serve, did, or approve-enrollment");
  const configDir = "/etc/vaultys-omarchy";
  const { username, expectedDid, allowedIds, approvalThreshold, peerHost } = JSON.parse(await readFile(join(configDir, "account.json"), "utf8"));
  const key = (await readFile(join(configDir, "kiosk.key"), "utf8")).trim();
  let nativeKeys;
  try {
    nativeKeys = JSON.parse(await readFile(join(configDir, "native.json"), "utf8"));
    if (!["login", "unlock", "enroll"].every(purpose => /^[0-9a-f]{64}$/.test(nativeKeys[purpose]))) throw new Error("Invalid screen keys");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const keyPath = "/var/lib/vaultys-omarchy/machine.key";
  let secret;
  try {
    secret = (await readFile(keyPath, "utf8")).trim();
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    secret = (await VaultysId.generateMachine("ed25519")).getSecret("base64");
    await writeFile(keyPath, secret, { mode: 0o600, flag: "wx" });
  }
  const { http, pam, admin } = createBroker({
    identity: VaultysId.fromSecret(secret, "base64"), username, expectedDid, allowedIds, approvalThreshold, key, peerHost, nativeKeys,
    webDir: "/usr/local/lib/vaultys-omarchy/web",
  });
  const pamSocket = join(RUN_DIR, "pam.sock");
  const adminSocket = join(RUN_DIR, "enroll.sock");
  admin.listen(adminSocket, async () => {
    await chmod(adminSocket, 0o600);
    pam.listen(pamSocket, async () => {
      await chmod(pamSocket, 0o666);
      if (nativeKeys) {
        if (Number(process.env.LISTEN_PID) !== process.pid || process.env.LISTEN_FDS !== "1") {
          throw new Error("Start VaultysID with its systemd socket");
        }
        http.listen({ fd: 3 });
      } else {
        http.listen(46731, "127.0.0.1");
      }
    });
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
