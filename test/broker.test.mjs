import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { EventEmitter, once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { connect } from "node:net";
import { Readable } from "node:stream";
import { join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { canonicalDid, createBroker } from "../dist/broker.mjs";

const checkout = process.env.WALLET_AUTH_CHECKOUT;
if (!checkout) throw new Error("Set WALLET_AUTH_CHECKOUT to the built wallet-auth checkout");
const require = createRequire(resolve(checkout, "packages/wallet-auth/package.json"));
const { Challenger, CryptoChannel, VaultysId, crypto } = require("@vaultys/id");
const { AirgapChannel } = await import(pathToFileURL(resolve(checkout, "packages/wallet-auth/dist/airgap/airgapChannel.js")));
const identity = (await VaultysId.generateMachine("ed25519")).toVersion(1);
const walletId = (await VaultysId.generatePerson("ed25519")).toVersion(1);
const wrongId = (await VaultysId.generatePerson("ed25519")).toVersion(1);
const key = randomBytes(32).toString("hex");

function challenge(wallet = walletId) {
  const protocol = new Challenger(wallet);
  protocol.createChallenge("p2p", "auth", 1, {});
  return protocol;
}

async function runBroker(t, port = 46732, expectedDid = walletId.did, nativeKeys, policy = {}) {
  const temporary = await mkdtemp("/tmp/vaultys-auth-");
  const socketPath = join(temporary, "pam.sock");
  const adminPath = join(temporary, "enroll.sock");
  const inMemory = process.env.VAULTYS_TEST_IN_MEMORY === "1";
  const origin = `http://localhost:${port}`;
  const server = createBroker({ identity, username: "tester", expectedDid, key, origin, nativeKeys, ...policy,
    webDir: fileURLToPath(new URL("../dist/web", import.meta.url)) });
  t.after(async () => {
    if (!inMemory) await Promise.all(Object.values(server).map(value => new Promise(resolve => value.close(resolve))));
    await rm(temporary, { recursive: true, force: true });
  });
  if (!inMemory) {
    server.http.listen(port, "127.0.0.1");
    server.pam.listen(socketPath);
    server.admin.listen(adminPath);
    await Promise.all(Object.values(server).map(value => once(value, "listening")));
  }

  const api = async (path, value, { bearer = key, site = origin, raw = false } = {}) => {
    const headers = { host: new URL(origin).host, origin: site, authorization: "Bearer " + bearer };
    const body = raw ? value : JSON.stringify(value);
    if (inMemory) {
      const request = Object.assign(Readable.from([Buffer.from(body)]), { headers, method: "POST", url: path });
      return new Promise(resolve => {
        const response = {
          setHeader() {},
          writeHead(status) { this.status = status; this.headersSent = true; },
          end(text) { resolve({ status: this.status, value: raw ? text : JSON.parse(text) }); },
        };
        server.http.emit("request", request, response);
      });
    }
    const response = await fetch(origin + path, { method: "POST", headers, body });
    return { status: response.status, value: raw ? await response.text() : await response.json() };
  };
  const line = async (requestText, endpoint, socketPath) => {
    const request = Buffer.from(requestText + "\n");
    if (inMemory) {
      return new Promise(resolve => {
        const socket = Object.assign(new EventEmitter(), {
          setTimeout() {},
          end(result) { resolve(result.trim()); this.emit("close"); },
        });
        endpoint.emit("connection", socket);
        socket.emit("data", request);
      });
    }
    const socket = connect(socketPath);
    socket.end(request);
    let status = "";
    for await (const chunk of socket) status += chunk.toString();
    return status.trim();
  };
  const redeem = (code, service, user = "tester") => line(JSON.stringify({ user, service, code }), server.pam, socketPath);
  const enroll = code => line(code, server.admin, adminPath);
  return { api, redeem, enroll, origin };
}

test("accepts the full fingerprint or DID", () => {
  assert.equal(canonicalDid(walletId.fingerprint), walletId.did);
  assert.throws(() => canonicalDid(walletId.fingerprint.slice(0, 10)));
});

test("encrypted PeerJS exchange issues one code for the selected PAM service and account", async t => {
  const { api, redeem } = await runBroker(t);
  assert.equal((await api("/api/start", { mode: "peerjs", purpose: "unlock" }, { bearer: "wrong" })).status, 403);
  assert.equal((await api("/api/start", { mode: "peerjs", purpose: "unlock" }, { site: "https://elsewhere.test" })).status, 403);
  const start = async () => (await api("/api/start", { mode: "peerjs", purpose: "unlock" })).value;
  function wire(attempt, wallet) {
    const invitation = new URL(decodeURIComponent(new URL(attempt.url).hash.slice(1)));
    const secret = crypto.Buffer.from(invitation.searchParams.get("key"), "hex");
    return () => api(attempt.peer.endpoint,
      CryptoChannel.encrypt(wallet.getCertificate(), secret).toString("base64"), { raw: true });
  }
  const foreign = await start();
  assert.equal((await wire(foreign, challenge(wrongId))()).value, "AA==");
  assert.equal((await api("/api/finish", { id: foreign.id })).status, 409);

  const attempt = await start();
  const invitation = new URL(decodeURIComponent(new URL(attempt.url).hash.slice(1)));
  const secret = crypto.Buffer.from(invitation.searchParams.get("key"), "hex");
  const wallet = challenge();
  const send = wire(attempt, wallet);
  await wallet.update(CryptoChannel.decrypt(crypto.Buffer.from((await send()).value, "base64"), secret));
  assert.equal(wallet.getContactId().toVersion(1).did, identity.did);
  assert.deepEqual(CryptoChannel.decrypt(crypto.Buffer.from((await send()).value, "base64"), secret), crypto.Buffer.alloc(0));
  assert.equal((await api("/api/status", { id: attempt.id })).value.state, "verified");
  const { code } = (await api("/api/finish", { id: attempt.id })).value;
  assert.match(code, /^V[0-9]{16}$/);
  assert.equal((await api("/api/finish", { id: attempt.id })).status, 409);
  assert.equal(await redeem(code, "sddm"), "NO");
  assert.equal(await redeem(code, "sudo"), "NO");
  assert.equal(await redeem(code, "omarchy-lock-password", "other"), "NO");
  assert.deepEqual((await Promise.all([redeem(code, "omarchy-lock-password"), redeem(code, "omarchy-lock-password")])).sort(), ["NO", "OK"]);
});

test("animated QR frames complete login through a local verifier", { timeout: 9000 }, async t => {
  const { api, redeem } = await runBroker(t, 46733);
  const attempt = (await api("/api/start", { mode: "airgap", purpose: "login" })).value;
  assert.equal(new URL(attempt.invitation).searchParams.get("id"), identity.id.toString("base64"));
  const screens = ["", ""];
  function optics(index) {
    let timer;
    return {
      display: { show: text => { screens[index] = text; } },
      camera: {
        start: read => { timer = setInterval(() => read(screens[1 - index]), 3); },
        stop: () => clearInterval(timer),
      },
      frameInterval: 10, linger: 50, ackTimeout: 1200,
    };
  }
  const app = new AirgapChannel(optics(0));
  const phone = AirgapChannel.fromConnectionString(app.getConnectionString(), optics(1));
  const wallet = challenge();
  const timeout = setTimeout(() => { void app.abort(); void phone.abort(); }, 7000);
  try {
    await Promise.all([app.start(), phone.start()]);
    await Promise.all([
      (async () => {
        const forward = async () => api("/api/airgap", { id: attempt.id, frame: (await app.receive()).toString("base64") });
        const initial = await forward();
        await app.send(crypto.Buffer.from(initial.value.reply, "base64"));
        assert.equal((await forward()).value.verified, true);
        await app.close();
      })(),
      (async () => {
        await phone.send(wallet.getCertificate());
        await wallet.update(await phone.receive());
        await phone.send(wallet.getCertificate());
        await phone.close();
      })(),
    ]);
    const { code } = (await api("/api/finish", { id: attempt.id })).value;
    assert.equal(await redeem(code, "omarchy-lock-password"), "NO");
    assert.equal(await redeem(code, "sddm"), "OK");
  } finally {
    clearTimeout(timeout);
    await Promise.all([app.abort(), phone.abort()]);
  }
});


test("first scan verifies a wallet and returns an administrator-only enrollment code", async t => {
  const { api, redeem, enroll } = await runBroker(t, 46734, null);
  assert.equal((await api("/api/info", {})).value.enrolled, false);
  for (const purpose of ["login", "unlock"]) {
    assert.equal((await api("/api/start", { mode: "peerjs", purpose })).status, 409);
  }
  async function pair(mode) {
    const attempt = (await api("/api/start", { mode, purpose: "enroll" })).value;
    const proof = challenge();
    assert.equal((await api("/api/finish", { id: attempt.id })).status, 409);
    if (mode === "airgap") {
      const forward = () => api("/api/airgap", { id: attempt.id, frame: proof.getCertificate().toString("base64") });
      await proof.update(crypto.Buffer.from((await forward()).value.reply, "base64"));
      assert.equal((await forward()).value.verified, true);
    } else {
      const invitation = new URL(decodeURIComponent(new URL(attempt.url).hash.slice(1)));
      assert.match(invitation.searchParams.get("name"), /Enroll VaultysID/);
      const secret = crypto.Buffer.from(invitation.searchParams.get("key"), "hex");
      const forward = () => api(attempt.peer.endpoint,
        CryptoChannel.encrypt(proof.getCertificate(), secret).toString("base64"), { raw: true });
      const initial = await forward();
      await proof.update(CryptoChannel.decrypt(crypto.Buffer.from(initial.value, "base64"), secret));
      await forward();
      assert.equal((await api("/api/status", { id: attempt.id })).value.state, "verified");
    }
    return (await api("/api/finish", { id: attempt.id })).value;
  }
  const pending = await pair("airgap");
  assert.match(pending.code, /^E[0-9]{16}$/);
  assert.equal(pending.did, walletId.did);
  assert.equal(await redeem(pending.code, "sddm"), "NO");
  assert.equal((await api("/api/info", {})).value.enrolled, false);
  const online = await pair("peerjs");
  assert.equal(await enroll(pending.code), "NO");
  assert.deepEqual((await Promise.all([enroll(online.code), enroll(online.code)])).sort(), ["NO", walletId.did]);
});

test("an existing wallet cannot be replaced from the kiosk", async t => {
  const { api } = await runBroker(t, 46735);
  assert.equal((await api("/api/info", {})).value.enrolled, true);
  assert.equal((await api("/api/start", { mode: "airgap", purpose: "enroll" })).status, 409);
});

const nativeKeys = { login: "a".repeat(64), unlock: "b".repeat(64), enroll: "c".repeat(64) };

test("native screens deliver verified approval directly through their own PAM scope", async t => {
  const { api, redeem } = await runBroker(t, 46736, walletId.did, nativeKeys);
  const screen = (purpose, mode, bearer = nativeKeys[purpose]) =>
    api("/native/screen", { purpose, mode }, { bearer, site: "null" });
  assert.equal((await screen("login", "", nativeKeys.unlock)).status, 403);
  assert.equal((await screen("login", "", key)).status, 403);
  assert.equal((await screen("enroll")).value.state, "unavailable");
  const waiting = (await screen("unlock", "airgap")).value;
  assert.equal(waiting.state, "waiting");
  assert.deepEqual((await api("/api/native/work", {})).value,
    { id: waiting.id, mode: "airgap", purpose: "unlock" });
  assert.equal((await api("/api/start", { mode: "airgap", purpose: "login", screen: waiting.id })).status, 409);
  const attempt = (await api("/api/start", { mode: "airgap", purpose: "unlock", screen: waiting.id })).value;
  const qrFrame = "data:image/png;base64,iVBORw0KGgo=";
  await api("/api/native/report", { screen: waiting.id, frame: qrFrame, response: "fake" });
  assert.equal((await screen("unlock")).value.frame, qrFrame);
  assert.equal((await api("/api/finish", { id: attempt.id })).status, 409);

  const wallet = challenge();
  const forward = () => api("/api/airgap", { id: attempt.id, frame: wallet.getCertificate().toString("base64") });
  await wallet.update(crypto.Buffer.from((await forward()).value.reply, "base64"));
  assert.equal((await forward()).value.verified, true);
  assert.deepEqual((await api("/api/finish", { id: attempt.id })).value, {});
  assert.deepEqual((await api("/api/native/work", {})).value, {});
  const approved = (await screen("unlock")).value;
  assert.equal(approved.state, "approved");
  assert.equal(approved.username, "tester");
  assert.match(approved.response, /^V[0-9]{16}$/);
  assert.equal(await redeem(approved.response, "sddm"), "NO");
  assert.equal(await redeem(approved.response, "omarchy-lock-password"), "OK");
  assert.equal(await redeem(approved.response, "omarchy-lock-password"), "NO");
  const next = (await screen("unlock")).value;
  assert.equal(next.state, "waiting");
  assert.notEqual(next.id, waiting.id);
});

test("native first-scan enrollment yields the verified DID only to the setup terminal", async t => {
  const { api, redeem } = await runBroker(t, 46737, null, nativeKeys);
  const screen = (purpose, bearer = nativeKeys[purpose]) =>
    api("/native/screen", { purpose }, { bearer, site: "null" });
  assert.equal((await screen("login")).value.state, "unavailable");
  const { id } = (await screen("enroll")).value;
  const attempt = (await api("/api/start", { mode: "peerjs", purpose: "enroll", screen: id })).value;
  const wallet = challenge();
  const invitation = new URL(decodeURIComponent(new URL(attempt.url).hash.slice(1)));
  const secret = crypto.Buffer.from(invitation.searchParams.get("key"), "hex");
  const forward = () => api(attempt.peer.endpoint,
    CryptoChannel.encrypt(wallet.getCertificate(), secret).toString("base64"), { raw: true });
  await wallet.update(CryptoChannel.decrypt(crypto.Buffer.from((await forward()).value, "base64"), secret));
  await forward();
  await api("/api/status", { id: attempt.id });
  assert.deepEqual((await api("/api/finish", { id: attempt.id })).value, {});
  assert.equal((await screen("enroll", nativeKeys.login)).status, 403);
  assert.deepEqual((await screen("enroll")).value, { state: "approved", did: walletId.did });
  assert.equal(await redeem("V0000000000000000", "sddm"), "NO");
});

test("Omarchy's greetd PAM service accepts native sign-in once", async t => {
  const { api, redeem } = await runBroker(t, 46738, walletId.did, nativeKeys);
  const screen = () => api("/native/screen", { purpose: "login" }, { bearer: nativeKeys.login, site: "null" });
  const entry = (await screen()).value;
  const attempt = (await api("/api/start", { mode: "peerjs", purpose: "login", screen: entry.id })).value;
  const wallet = challenge();
  const invitation = new URL(decodeURIComponent(new URL(attempt.url).hash.slice(1)));
  const secret = crypto.Buffer.from(invitation.searchParams.get("key"), "hex");
  const forward = () => api(attempt.peer.endpoint,
    CryptoChannel.encrypt(wallet.getCertificate(), secret).toString("base64"), { raw: true });
  await wallet.update(CryptoChannel.decrypt(crypto.Buffer.from((await forward()).value, "base64"), secret));
  await forward();
  assert.equal((await api("/api/status", { id: attempt.id })).value.state, "verified");
  assert.deepEqual((await api("/api/finish", { id: attempt.id })).value, {});
  const { response } = (await screen()).value;
  assert.equal(await redeem(response, "omarchy-lock-password"), "NO");
  assert.equal(await redeem(response, "omarchy-login"), "OK");
  assert.equal(await redeem(response, "omarchy-login"), "NO");
});

// Each call performs a fresh cryptographic exchange, even when the same wallet scans twice.
async function approve(api, wallet, { purpose = "login", mode = "airgap", screen, session } = {}) {
  const attempt = (await api("/api/start", { mode, purpose, screen, session })).value;
  assert.ok(attempt.id);
  const proof = challenge(wallet);
  if (mode === "airgap") {
    const forward = () => api("/api/airgap", { id: attempt.id, frame: proof.getCertificate().toString("base64") });
    const first = await forward();
    assert.equal(first.status, 200);
    await proof.update(crypto.Buffer.from(first.value.reply, "base64"));
    const verified = await forward();
    if (verified.status !== 200) return verified;
    assert.equal(verified.value.verified, true);
  } else {
    const invitation = new URL(decodeURIComponent(new URL(attempt.url).hash.slice(1)));
    const secret = crypto.Buffer.from(invitation.searchParams.get("key"), "hex");
    const forward = () => api(attempt.peer.endpoint,
      CryptoChannel.encrypt(proof.getCertificate(), secret).toString("base64"), { raw: true });
    await proof.update(CryptoChannel.decrypt(crypto.Buffer.from((await forward()).value, "base64"), secret));
    await forward();
    const verified = await api("/api/status", { id: attempt.id });
    if (verified.status !== 200) return verified;
    assert.equal(verified.value.state, "verified");
  }
  return api("/api/finish", { id: attempt.id });
}
const allowedIds = [walletId, wrongId].map((wallet, i) => ({ did: wallet.did, label: "Wallet " + i }));
const policy = { allowedIds, approvalThreshold: 2 };

test("2-of-2 requires distinct allowed wallets and consumes the approval session", async t => {
  const { api, redeem } = await runBroker(t, 46739, null, undefined, policy);
  const first = (await approve(api, walletId)).value;
  assert.equal(first.pending, true);
  assert.equal(first.approvals, 1);
  assert.equal(first.code, undefined);
  const duplicate = (await approve(api, walletId, { session: first.session })).value;
  assert.equal(duplicate.duplicate, true);
  assert.equal(duplicate.approvals, 1);
  assert.equal(duplicate.code, undefined);
  const last = (await approve(api, wrongId, { mode: "peerjs", session: first.session })).value;
  assert.match(last.code, /^V[0-9]{16}$/);
  assert.equal(await redeem(last.code, "sddm"), "OK");
  assert.equal(await redeem(last.code, "sddm"), "NO");
  assert.equal((await api("/api/start", { mode: "airgap", purpose: "login", session: first.session })).status, 409);
});

test("unknown wallets cannot contribute through either transport", async t => {
  const { api } = await runBroker(t, 46740, null, undefined, policy);
  const unknown = (await VaultysId.generatePerson("ed25519")).toVersion(1);
  for (const mode of ["airgap", "peerjs"]) {
    const result = await approve(api, unknown, { mode });
    assert.equal(result.status, 400);
    assert.equal(result.value.code, undefined);
  }
});

test("native 2-of-2 displays progress and issues a scoped response only at threshold", async t => {
  const { api, redeem } = await runBroker(t, 46741, null, nativeKeys, policy);
  const poll = purpose => api("/native/screen", { purpose, mode: "airgap" }, { bearer: nativeKeys[purpose], site: "null" });
  const entry = (await poll("unlock")).value;
  const first = await approve(api, walletId, { purpose: "unlock", screen: entry.id });
  assert.equal(first.value.pending, true);
  const waiting = (await poll("unlock")).value;
  assert.equal(waiting.approvals, 1);
  assert.equal(waiting.required, 2);
  assert.equal(waiting.response, undefined);
  await approve(api, wrongId, { purpose: "unlock", screen: entry.id });
  const approved = (await poll("unlock")).value;
  assert.match(approved.response, /^V[0-9]{16}$/);
  assert.equal(await redeem(approved.response, "sddm"), "NO");
  assert.equal(await redeem(approved.response, "omarchy-lock-password"), "OK");
  assert.equal((await poll("unlock")).value.approvals, 0);
});

test("switching native purpose cannot reuse partial approvals", async t => {
  const { api } = await runBroker(t, 46742, null, nativeKeys, policy);
  const poll = purpose => api("/native/screen", { purpose, mode: "airgap" }, { bearer: nativeKeys[purpose], site: "null" });
  const login = (await poll("login")).value;
  await approve(api, walletId, { screen: login.id });
  const unlock = (await poll("unlock")).value;
  assert.equal(unlock.approvals, 0);
  const result = (await approve(api, wrongId, { purpose: "unlock", screen: unlock.id })).value;
  assert.equal(result.pending, true);
  assert.equal(result.approvals, 1);
});

test("clearing a session discards partial approvals", async t => {
  const { api } = await runBroker(t, 46743, null, undefined, policy);
  const first = (await approve(api, walletId)).value;
  await api("/api/clear", {});
  assert.equal((await api("/api/start", { purpose: "login", mode: "airgap", session: first.session })).status, 409);
  const fresh = (await approve(api, wrongId)).value;
  assert.equal(fresh.pending, true);
  assert.equal(fresh.approvals, 1);
});

test("partial approvals expire within five minutes", async t => {
  let time = 0;
  t.mock.method(performance, "now", () => time);
  const { api } = await runBroker(t, 46744, null, undefined, policy);
  const first = (await approve(api, walletId)).value;
  time = 300_001;
  assert.equal((await api("/api/start", { purpose: "login", mode: "airgap", session: first.session })).status, 409);
});

test("adding another wallet requires a root-only enrollment window", async t => {
  const { api, enroll } = await runBroker(t, 46745, walletId.did, nativeKeys);
  const poll = purpose => api("/native/screen", { purpose, mode: "airgap" }, { bearer: nativeKeys[purpose], site: "null" });
  assert.equal((await poll("enroll")).value.state, "unavailable");
  assert.equal(await enroll("begin-enrollment"), "OK");
  assert.equal((await poll("login")).value.state, "unavailable");
  const entry = (await poll("enroll")).value;
  assert.equal((await approve(api, wrongId, { purpose: "enroll", screen: entry.id })).status, 200);
  assert.equal((await poll("enroll")).value.did, wrongId.did);
  assert.equal(await enroll("end-enrollment"), "OK");
  assert.equal((await poll("enroll")).value.state, "unavailable");
});

test("invalid thresholds and duplicate IDs are rejected at startup", () => {
  const base = { identity, username: "tester", key };
  for (const approvalThreshold of [0, -1, 3, 1.5, "2"]) {
    assert.throws(() => createBroker({ ...base, allowedIds, approvalThreshold }));
  }
  assert.throws(() => createBroker({ ...base, allowedIds: [walletId.did, walletId.did] }));
  assert.throws(() => createBroker({ ...base, allowedIds: null }));
});

test("returning to password cancels partial approvals without affecting another screen", async t => {
  const { api } = await runBroker(t, 46746, null, nativeKeys, policy);
  const poll = purpose => api("/native/screen", { purpose, mode: "airgap" }, { bearer: nativeKeys[purpose], site: "null" });
  const entry = (await poll("unlock")).value;
  await approve(api, walletId, { purpose: "unlock", screen: entry.id });
  assert.equal((await api("/native/cancel", { purpose: "unlock", screen: entry.id }, { bearer: nativeKeys.login })).status, 403);
  assert.equal((await poll("unlock")).value.approvals, 1);
  await api("/native/cancel", { purpose: "unlock", screen: entry.id }, { bearer: nativeKeys.unlock });
  const fresh = (await poll("unlock")).value;
  assert.equal(fresh.approvals, 0);
  assert.notEqual(fresh.id, entry.id);
  await approve(api, wrongId, { purpose: "unlock", screen: fresh.id });
  await api("/native/cancel", { purpose: "unlock", screen: entry.id }, { bearer: nativeKeys.unlock });
  assert.equal((await poll("unlock")).value.approvals, 1);
});

test("1-of-n permits either enrolled wallet", async t => {
  const { api, redeem } = await runBroker(t, 46747, null, undefined, { allowedIds, approvalThreshold: 1 });
  for (const wallet of [walletId, wrongId]) {
    const result = await approve(api, wallet);
    assert.match(result.value.code, /^V[0-9]{16}$/);
    assert.equal(await redeem(result.value.code, "sddm"), "OK");
  }
});

test("2-of-3 accepts a valid subset rather than requiring every allowed wallet", async t => {
  const third = (await VaultysId.generatePerson("ed25519")).toVersion(1);
  const { api, redeem } = await runBroker(t, 46748, null, undefined,
    { allowedIds: [...allowedIds, { did: third.did, label: "Third" }], approvalThreshold: 2 });
  const first = (await approve(api, wrongId)).value;
  const last = (await approve(api, third, { session: first.session })).value;
  assert.equal(await redeem(last.code, "sddm"), "OK");
});

test("enrollment windows expire and do not accept public kiosk authorization", async t => {
  let time = 0;
  t.mock.method(performance, "now", () => time);
  const { api, enroll } = await runBroker(t, 46749, walletId.did, nativeKeys);
  assert.equal((await api("/native/screen", { purpose: "enroll" }, { bearer: key })).status, 403);
  await enroll("begin-enrollment");
  time = 300_001;
  assert.equal((await api("/native/screen", { purpose: "enroll" }, { bearer: nativeKeys.enroll })).value.state, "unavailable");
});

test("native QR snapshots stay readable after newer animation frames and publish camera progress", async t => {
  const { api } = await runBroker(t, 46750, walletId.did, nativeKeys);
  const poll = () => api("/native/screen", { purpose: "unlock", mode: "airgap" }, { bearer: nativeKeys.unlock });
  const { id } = (await poll()).value;
  const frames = Array.from({ length: 5 }, (_, i) =>
    'data:image/png;base64,' + Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.from([i])]).toString('base64'));
  await api('/api/native/report', { screen: id, frame: frames[0], cameraReady: true, framesRead: 0 });
  const snapshot = (await poll()).value;
  assert.equal(snapshot.frame, frames[0]);
  assert.equal(snapshot.cameraReady, true);
  assert.equal(snapshot.framesRead, 0);
  for (const frame of frames.slice(1)) await api('/api/native/report', { screen: id, frame });
  // The snapshot includes its own bytes; no expiring second HTTP fetch is needed.
  assert.deepEqual(Buffer.from(snapshot.frame.split(',')[1], 'base64'), Buffer.from(frames[0].split(',')[1], 'base64'));
  assert.equal((await poll()).value.frame, frames.at(-1));
  await api('/api/native/report', { screen: id, cameraReady: true, framesRead: 12 });
  const progress = (await poll()).value;
  assert.equal(progress.frame, frames.at(-1));
  assert.equal(progress.framesRead, 12);
});

// A software GATT link exercises the same encrypted, 20-byte packet protocol as
// WalletID. Hardware/BlueZ registration is tested separately by the Python suite.
async function bleFixture() {
  const { BleChannel } = await import('../ble-transport.mjs');
  const phones = [];
  class Radio extends EventEmitter {
    async start() { this.emit('connected'); }
    async send(packet) {
      if (this.closed) throw new Error('Bluetooth disconnected');
      this.other.emit('data', packet);
    }
    async close() {
      if (this.closed) return;
      this.closed = true;
      this.other.emit('failure', new Error('Bluetooth disconnected'));
    }
  }
  const factory = options => {
    const a = new Radio(), b = new Radio();
    a.other = b; b.other = a;
    const phone = new BleChannel({ key: options.key, cipher: CryptoChannel, driver: b });
    phones.push(phone);
    return new BleChannel({ ...options, cipher: CryptoChannel, driver: a });
  };
  return { factory, phones };
}
async function bleProof(api, phone, wallet) {
  const proof = challenge(wallet);
  await phone.send(proof.getCertificate());
  await proof.update(await phone.receive());
  await phone.send(proof.getCertificate());
}
async function bleStatus(api, id) {
  for (let i = 0; i < 50; i++) {
    const result = await api('/api/status', { id });
    if (result.value.state !== 'waiting') return result;
    await new Promise(resolve => setTimeout(resolve, 2));
  }
  assert.fail('Bluetooth verification did not finish');
}

test('BLE verifies a real proof and issues a single-use login response', async t => {
  const { factory, phones } = await bleFixture();
  const { api, redeem } = await runBroker(t, 46751, walletId.did, undefined, { bleFactory: factory });
  const attempt = (await api('/api/start', { mode: 'ble', purpose: 'login' })).value;
  const invitation = new URL(attempt.invitation);
  assert.equal(invitation.hostname, 'ble');
  assert.equal(invitation.searchParams.get('key'), phones[0].key);
  assert.equal(invitation.searchParams.get('id'), identity.id.toString('base64'));
  assert.equal((await api('/api/finish', { id: attempt.id })).status, 409);
  assert.equal((await api('/api/airgap', { id: attempt.id, frame: challenge().getCertificate().toString('base64') })).status, 409);
  await bleProof(api, phones[0], walletId);
  assert.equal((await bleStatus(api, attempt.id)).value.state, 'verified');
  const result = (await api('/api/finish', { id: attempt.id })).value;
  assert.equal(await redeem(result.code, 'omarchy-lock-password'), 'NO');
  assert.equal(await redeem(result.code, 'sddm'), 'OK');
  assert.equal(await redeem(result.code, 'sddm'), 'NO');
});

test('BLE refuses a wallet outside the allowlist', async t => {
  const { factory, phones } = await bleFixture();
  const { api } = await runBroker(t, 46752, walletId.did, undefined, { bleFactory: factory });
  const attempt = (await api('/api/start', { mode: 'ble', purpose: 'unlock' })).value;
  await phones[0].send(challenge(wrongId).getCertificate());
  assert.equal((await bleStatus(api, attempt.id)).value.state, 'refused');
  assert.equal((await api('/api/finish', { id: attempt.id })).status, 409);
});

test('BLE contributes distinct approvals to the native 2-of-2 policy', async t => {
  const { factory, phones } = await bleFixture();
  const { api, redeem } = await runBroker(t, 46753, null, nativeKeys, { ...policy, bleFactory: factory });
  const poll = () => api('/native/screen', { purpose: 'unlock', mode: 'ble' }, { bearer: nativeKeys.unlock });
  const entry = (await poll()).value;
  for (const [index, wallet] of [walletId, walletId, wrongId].entries()) {
    const attempt = (await api('/api/start', { mode: 'ble', purpose: 'unlock', screen: entry.id })).value;
    await bleProof(api, phones[index], wallet);
    assert.equal((await bleStatus(api, attempt.id)).value.state, 'verified');
    const result = (await api('/api/finish', { id: attempt.id })).value;
    if (index < 2) {
      assert.equal(result.pending, true);
      assert.equal(result.approvals, 1);
      assert.equal(result.duplicate, index === 1);
      assert.equal((await poll()).value.response, undefined);
    }
  }
  const approved = (await poll()).value;
  assert.equal(await redeem(approved.response, 'omarchy-lock-password'), 'OK');
});

test('cancelling BLE prevents an old signed reply approving a new attempt', async t => {
  const { factory, phones } = await bleFixture();
  const { api } = await runBroker(t, 46754, walletId.did, undefined, { bleFactory: factory });
  const old = (await api('/api/start', { mode: 'ble', purpose: 'login' })).value;
  const proof = challenge();
  await phones[0].send(proof.getCertificate());
  await proof.update(await phones[0].receive());
  await api('/api/cancel', { id: old.id });
  const fresh = (await api('/api/start', { mode: 'ble', purpose: 'login' })).value;
  assert.notEqual(new URL(old.invitation).searchParams.get('key'), new URL(fresh.invitation).searchParams.get('key'));
  await assert.rejects(phones[0].send(proof.getCertificate()), /disconnected/);
  assert.equal((await api('/api/finish', { id: old.id })).status, 409);
  assert.equal((await api('/api/finish', { id: fresh.id })).status, 409);
  await api('/api/cancel', { id: fresh.id });
});

test('BLE enrollment adds only a cryptographically verified identity', async t => {
  const { factory, phones } = await bleFixture();
  const { api, enroll } = await runBroker(t, 46755, walletId.did, nativeKeys, { bleFactory: factory });
  await enroll('begin-enrollment');
  const poll = () => api('/native/screen', { purpose: 'enroll', mode: 'ble' }, { bearer: nativeKeys.enroll });
  const entry = (await poll()).value;
  const attempt = (await api('/api/start', { mode: 'ble', purpose: 'enroll', screen: entry.id })).value;
  await bleProof(api, phones[0], wrongId);
  await bleStatus(api, attempt.id);
  await api('/api/finish', { id: attempt.id });
  assert.equal((await poll()).value.did, wrongId.did);
  await enroll('end-enrollment');
});

test('an unavailable BLE adapter fails without issuing an approval', async t => {
  let closed = false;
  const bleFactory = () => ({ start: async () => { throw new Error('No adapter'); }, close: async () => { closed = true; } });
  const { api } = await runBroker(t, 46756, walletId.did, undefined, { bleFactory });
  assert.equal((await api('/api/start', { mode: 'ble', purpose: 'login' })).status, 400);
  assert.equal(closed, true);
  assert.equal((await api('/api/finish', { id: 'fake' })).status, 409);
});
