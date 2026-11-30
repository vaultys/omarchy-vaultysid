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

async function runBroker(t, port = 46732, expectedDid = walletId.did, nativeKeys) {
  const temporary = await mkdtemp("/tmp/vaultys-auth-");
  const socketPath = join(temporary, "pam.sock");
  const adminPath = join(temporary, "enroll.sock");
  const inMemory = process.env.VAULTYS_TEST_IN_MEMORY === "1";
  const origin = `http://localhost:${port}`;
  const server = createBroker({ identity, username: "tester", expectedDid, key, origin, nativeKeys,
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
    const response = await fetch(`http://127.0.0.1:${port}` + path, { method: "POST", headers, body });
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
  assert.match((await screen("unlock")).value.frame, /\/native\/frame\/[a-f0-9]{64}$/);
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
