import { t as require_node } from "./chunks/vendor-D1V1v8Kf.mjs";
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { chmod, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { connect, createServer as createServer$1 } from "node:net";
import { join } from "node:path";
import { hostname } from "node:os";
import { pathToFileURL } from "node:url";
import { spawn } from "node:child_process";
import { EventEmitter, once } from "node:events";
import { createInterface } from "node:readline";
var import_node = require_node();
function bleServiceUuid(key) {
	if (!/^[0-9a-f]{64}$/.test(key)) throw new Error("Invalid Bluetooth session key");
	const hex = createHash("sha256").update(`vaultys-ble/${key}`).digest("hex").slice(0, 32);
	return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
var BluezDriver = class extends EventEmitter {
	constructor({ spawnProcess = spawn } = {}) {
		super();
		this.spawnProcess = spawnProcess;
		this.pending = /* @__PURE__ */ new Map();
		this.sequence = 0;
		this.closed = false;
	}
	async start(service) {
		this.child = this.spawnProcess("/usr/bin/python3", ["-I", "/usr/local/lib/vaultys-omarchy/ble-peripheral"], { stdio: [
			"pipe",
			"pipe",
			"pipe"
		] });
		this.child.on("error", (error) => this.fail(error));
		this.child.on("exit", () => {
			if (!this.closed) this.fail(/* @__PURE__ */ new Error("Bluetooth helper stopped"));
		});
		this.child.stderr.resume();
		this.child.stdin.on("error", (error) => this.fail(error));
		this.lines = createInterface({ input: this.child.stdout });
		this.lines.on("line", (line) => {
			try {
				if (line.length > 4096) throw new Error("Oversized Bluetooth event");
				const event = JSON.parse(line);
				if (event.state === "error") {
					if (typeof event.code === "string" && /^[A-Za-z0-9_.-]{1,80}$/.test(event.code)) console.error(`VaultysID Bluetooth: ${event.code}`);
					return this.fail(/* @__PURE__ */ new Error("Bluetooth adapter unavailable; check Bluetooth is enabled and supports BLE advertising"));
				}
				if (event.state === "disconnected") return this.fail(/* @__PURE__ */ new Error("Bluetooth disconnected"));
				if (event.state === "sent") {
					this.pending.get(event.id)?.resolve();
					this.pending.delete(event.id);
				} else if (event.state === "data") {
					if (typeof event.packet !== "string" || !/^[A-Za-z0-9+/]+={0,2}$/.test(event.packet) || event.packet.length > 684) throw new Error("Invalid Bluetooth packet");
					this.emit("data", Buffer.from(event.packet, "base64"));
				} else if (["ready", "connected"].includes(event.state)) this.emit(event.state);
			} catch (error) {
				this.fail(error);
			}
		});
		const ready = once(this, "ready");
		const failure = once(this, "failure").then(([error]) => {
			throw error;
		});
		const timeout = setTimeout(() => this.fail(/* @__PURE__ */ new Error("Bluetooth adapter did not become ready")), 4e3);
		this.write({ service });
		try {
			await Promise.race([ready, failure]);
		} finally {
			clearTimeout(timeout);
		}
	}
	write(value) {
		if (this.failure) throw this.failure;
		if (!this.child || this.closed || !this.child.stdin.writable) throw new Error("Bluetooth helper is closed");
		this.child.stdin.write(JSON.stringify(value) + "\n");
	}
	send(packet) {
		return new Promise((resolve, reject) => {
			const id = ++this.sequence;
			this.pending.set(id, {
				resolve,
				reject
			});
			try {
				this.write({
					id,
					packet: Buffer.from(packet).toString("base64")
				});
			} catch (error) {
				this.pending.delete(id);
				reject(error);
			}
		});
	}
	fail(error) {
		if (this.closed || this.failure) return;
		this.failure = error;
		for (const pending of this.pending.values()) pending.reject(error);
		this.pending.clear();
		this.emit("failure", error);
	}
	async close() {
		if (this.closed) return;
		this.fail(/* @__PURE__ */ new Error("Bluetooth closed"));
		this.closed = true;
		for (const pending of this.pending.values()) pending.reject(/* @__PURE__ */ new Error("Bluetooth closed"));
		this.pending.clear();
		this.lines?.close();
		if (this.child?.pid && this.child.exitCode === null && this.child.signalCode === null) {
			const exited = once(this.child, "exit").catch(() => {});
			this.child.kill("SIGTERM");
			const kill = setTimeout(() => this.child.kill("SIGKILL"), 1500);
			try {
				await exited;
			} finally {
				clearTimeout(kill);
			}
		}
	}
};
var BleChannel = class {
	constructor({ key, cipher, driver = new BluezDriver(), onState = () => {} }) {
		this.key = key;
		this.service = bleServiceUuid(key);
		this.secret = Buffer.from(key, "hex");
		this.cipher = cipher;
		this.driver = driver;
		this.onState = onState;
		this.inbox = [];
		this.waiters = [];
		this.partial = [];
		this.length = 0;
		this.chain = Promise.resolve();
		driver.on("data", (packet) => {
			try {
				this.read(packet);
			} catch (error) {
				this.fail(error);
			}
		});
		driver.on("connected", () => onState("connected"));
		driver.on("failure", (error) => this.fail(error));
	}
	async start() {
		this.onState("starting");
		await this.driver.start(this.service);
		if (this.failure) throw this.failure;
		if (this.closed) throw new Error("Bluetooth cancelled");
		this.onState("advertising");
	}
	read(packet) {
		if (this.closed || this.failure || this.peerClosed) return;
		if (!packet.length || packet.length > 512 || ![
			0,
			1,
			2
		].includes(packet[0]) || (packet[0] === 2 ? packet.length !== 1 : packet.length < 2)) throw new Error("Invalid Bluetooth packet");
		if (packet[0] === 2) {
			this.peerClosed = true;
			for (const waiter of this.waiters.splice(0)) waiter.reject(/* @__PURE__ */ new Error("Bluetooth peer closed"));
			return;
		}
		this.length += packet.length - 1;
		if (this.length > 64e3) throw new Error("Bluetooth message too large");
		this.partial.push(packet.subarray(1));
		if (packet[0] === 0) return;
		const sealed = Buffer.concat(this.partial);
		this.partial = [];
		this.length = 0;
		const message = Buffer.from(this.cipher.decrypt(sealed, this.secret));
		const waiter = this.waiters.shift();
		if (waiter) waiter.resolve(message);
		else {
			if (this.inbox.length >= 2) throw new Error("Too many Bluetooth messages");
			this.inbox.push(message);
		}
	}
	receive() {
		if (this.closed) return Promise.reject(/* @__PURE__ */ new Error("Bluetooth closed"));
		if (this.inbox.length) return Promise.resolve(this.inbox.shift());
		if (this.failure) return Promise.reject(this.failure);
		if (this.peerClosed) return Promise.reject(/* @__PURE__ */ new Error("Bluetooth peer closed"));
		return new Promise((resolve, reject) => this.waiters.push({
			resolve,
			reject
		}));
	}
	send(data) {
		const send = async () => {
			if (this.closed || this.failure) throw this.failure ?? /* @__PURE__ */ new Error("Bluetooth closed");
			const sealed = Buffer.from(this.cipher.encrypt(Buffer.from(data), this.secret));
			if (sealed.length > 64e3) throw new Error("Bluetooth message too large");
			for (let offset = 0; offset < sealed.length; offset += 19) await this.driver.send(Buffer.concat([Buffer.from([offset + 19 >= sealed.length ? 1 : 0]), sealed.subarray(offset, offset + 19)]));
		};
		const result = this.chain.then(send);
		this.chain = result.catch(() => {});
		return result;
	}
	fail(error) {
		if (this.failure || this.closed) return;
		this.failure = error;
		this.partial = [];
		for (const waiter of this.waiters.splice(0)) waiter.reject(error);
		this.onState("failed");
	}
	async close() {
		if (this.closed) return;
		this.closed = true;
		for (const waiter of this.waiters.splice(0)) waiter.reject(/* @__PURE__ */ new Error("Bluetooth closed"));
		this.inbox = [];
		this.partial = [];
		await this.driver.close();
	}
};
const { Buffer: Buffer$2 } = import_node.crypto;
const DEFAULT_WALLET_URL = "https://wallet.vaultys.net";
const DEFAULT_PEERJS_HOST = "0.peerjs.com";
function walletInvitation(link, walletUrl = DEFAULT_WALLET_URL) {
	const url = new URL(walletUrl);
	if (url.protocol !== "https:") throw new Error("Wallet URL must use HTTPS");
	url.hash = encodeURIComponent(link);
	return url.href;
}
function addAppIdentity(link, app, name) {
	const url = new URL(link);
	url.searchParams.set("protocol", "p2p");
	url.searchParams.set("service", "auth");
	url.searchParams.set("v", "1");
	url.searchParams.set("id", app.id.toString("base64"));
	if (name) url.searchParams.set("name", name.slice(0, 64));
	return url.href;
}
/** One responder-side exchange. Keep it private to the current attempt. */
var WalletExchange = class {
	expectedDid;
	challenger;
	phase = "initial";
	constructor(identity, timeoutMs, expectedDid) {
		this.expectedDid = expectedDid;
		this.challenger = new import_node.Challenger(identity, timeoutMs);
	}
	async advance(frame) {
		const phase = this.phase;
		if (phase !== "initial" && phase !== "proof") throw new Error("Wallet exchange is closed");
		this.phase = "failed";
		const certificate = import_node.Challenger.deserializeCertificate(frame);
		if (certificate.protocol !== "p2p" || certificate.service !== "auth") throw new Error("Unexpected wallet protocol");
		if (phase === "initial") {
			if (certificate.state !== 0 || !certificate.pk1) throw new Error("Expected a wallet challenge");
			const candidate = import_node.VaultysId.fromId(certificate.pk1).toVersion(1);
			if (this.expectedDid && candidate.did !== this.expectedDid) throw new Error("Unexpected wallet");
			await this.challenger.update(frame);
			this.phase = "proof";
			return { reply: this.challenger.getCertificate() };
		}
		if (!Buffer$2.from(import_node.Challenger.serializeCertificate(certificate)).equals(this.challenger.getUnsignedChallenge())) throw new Error("Wallet proof does not match the attempt");
		await this.challenger.update(frame);
		if (!this.challenger.isComplete()) throw new Error("Incomplete wallet proof");
		const contact = this.challenger.getContactId().toVersion(1);
		this.phase = "done";
		return { wallet: {
			did: contact.did,
			publicId: contact.id.toString("base64")
		} };
	}
};
const { Buffer: Buffer$1 } = import_node.crypto;
const hash = (input) => createHash("sha256").update(input).digest("hex");
const refusal = "AA==";
/** A single-process verifier. All frame, status and finish calls for an attempt must reach this instance. */
var WalletAuthServer = class {
	options;
	identity;
	origin;
	peerHost;
	walletUrl;
	ttlMs;
	maxAttempts;
	attempts = /* @__PURE__ */ new Map();
	registrations = /* @__PURE__ */ new Map();
	constructor(options) {
		this.options = options;
		const url = new URL(options.origin);
		if (!(options.allowLocalhost && url.protocol === "http:" && url.hostname === "localhost") && url.protocol !== "https:" || url.origin !== options.origin) throw new Error("Configure the app's canonical HTTPS origin");
		this.identity = import_node.VaultysId.fromSecret(options.identity.getSecret()).toVersion(1);
		if (!this.identity.isMachine()) throw new Error("Wallet sign-in requires a machine identity");
		this.origin = url.origin;
		this.peerHost = options.peerHost ?? "0.peerjs.com";
		if (!/^[a-z0-9.-]+$/i.test(this.peerHost)) throw new Error("Configure a PeerJS host name");
		this.walletUrl = options.walletUrl ?? "https://wallet.vaultys.net";
		walletInvitation("vaultys://register", this.walletUrl);
		this.ttlMs = options.ttlMs ?? 12e4;
		this.maxAttempts = options.maxAttempts ?? 1e3;
		if (!Number.isSafeInteger(this.ttlMs) || this.ttlMs <= 0 || !Number.isSafeInteger(this.maxAttempts) || this.maxAttempts <= 0) throw new Error("Attempt lifetime and limit must be positive integers");
	}
	async wellKnown() {
		return {
			serverId: this.identity.id.toString("base64"),
			signature: (await this.identity.signChallenge(new URL(this.origin).host)).toString("base64"),
			timestamp: Date.now()
		};
	}
	link(key) {
		return `vaultys://register?${new URLSearchParams({
			url: this.origin + "/api/auth/connect",
			key,
			v: "1"
		})}`;
	}
	remove(id, attempt) {
		this.attempts.delete(id);
		this.registrations.delete(attempt.registration);
		attempt.state = "refused";
	}
	async start({ browserSession, mode = "https", enrolledWalletId, expectedDid }) {
		if (!browserSession) throw new Error("A browser session is required");
		if (![
			"https",
			"peerjs",
			"code",
			"peer-code"
		].includes(mode)) throw new Error("Unknown sign-in mode");
		const byCode = mode === "code" || mode === "peer-code";
		const peer = mode === "peerjs" || mode === "peer-code";
		let secret = null;
		if (byCode) {
			if (!enrolledWalletId) throw new Error("An enrolled wallet is required for code sign-in");
			const wallet = import_node.VaultysId.fromId(enrolledWalletId, void 0, "base64").toVersion(1);
			if (expectedDid && expectedDid !== wallet.did) throw new Error("The enrolled wallet does not match");
			expectedDid = wallet.did;
			secret = await this.identity.performDiffieHellman(wallet);
			if (!secret) throw new Error("This wallet cannot use short codes");
		}
		const now = Date.now();
		const browser = hash(browserSession);
		for (const [id, attempt] of this.attempts) if (attempt.expiresAt <= now || attempt.browser === browser) this.remove(id, attempt);
		if (this.attempts.size >= this.maxAttempts) throw new Error("Too many sign-in attempts");
		let key = randomBytes(32).toString("hex");
		let code;
		let registration;
		do {
			if (secret) {
				code = (peer ? "1" : "0") + randomInt(1e7).toString().padStart(7, "0");
				const scope = peer ? `vaultys-code-peer|v1|${code}|${this.identity.did}` : `vaultys-code-http|v1|${code}|${this.origin}`;
				key = createHmac("sha256", secret).update(scope).digest("hex");
			}
			registration = hash(`vaultys-${key}-server`);
		} while (this.registrations.has(registration));
		const id = randomBytes(24).toString("base64url");
		const expiresAt = now + (byCode ? Math.min(6e4, this.ttlMs) : this.ttlMs);
		const attempt = {
			browser,
			expiresAt,
			key,
			registration,
			state: "waiting",
			busy: false,
			exchange: new WalletExchange(this.identity, Math.min(this.ttlMs, 6e4), expectedDid)
		};
		this.attempts.set(id, attempt);
		this.registrations.set(registration, attempt);
		const result = {
			id,
			expiresAt,
			code
		};
		if (peer) {
			const host = byCode ? DEFAULT_PEERJS_HOST : this.peerHost;
			result.peer = {
				host,
				peerId: hash(`vaultys-initiator-${key}`),
				endpoint: `/api/auth/connect/${registration}`
			};
			if (!byCode) result.url = walletInvitation(addAppIdentity(`vaultys://peerjs?${new URLSearchParams({
				key,
				host
			})}`, this.identity, this.options.name), this.walletUrl);
		} else if (!byCode) result.url = walletInvitation(this.link(key), this.walletUrl);
		return result;
	}
	/** Accept one sealed, base64 frame using WalletID's BrowserChannel wire format. */
	async walletFrame(registration, body) {
		const attempt = this.registrations.get(registration);
		if (!attempt || attempt.expiresAt <= Date.now() || attempt.busy || attempt.state !== "waiting" && attempt.state !== "exchanging") return refusal;
		if (body.length > 256e3 || !/^[A-Za-z0-9+/]+={0,2}$/.test(body)) return refusal;
		const key = Buffer$1.from(attempt.key, "hex");
		let frame;
		try {
			frame = import_node.CryptoChannel.decrypt(Buffer$1.from(body, "base64"), key);
		} catch {
			return refusal;
		}
		attempt.busy = true;
		try {
			const result = await attempt.exchange.advance(frame);
			if (this.registrations.get(registration) !== attempt || attempt.expiresAt <= Date.now()) return refusal;
			if (result.wallet) {
				attempt.wallet = result.wallet;
				attempt.state = "verified";
			} else attempt.state = "exchanging";
			return import_node.CryptoChannel.encrypt(Buffer$1.from(result.reply ?? /* @__PURE__ */ new Uint8Array()), key).toString("base64");
		} catch {
			attempt.state = "refused";
			return refusal;
		} finally {
			attempt.busy = false;
		}
	}
	owned(id, browserSession) {
		const attempt = this.attempts.get(id);
		if (!attempt || attempt.expiresAt <= Date.now()) return void 0;
		if (!timingSafeEqual(Buffer$1.from(attempt.browser, "hex"), Buffer$1.from(hash(browserSession), "hex"))) return void 0;
		return attempt;
	}
	status(id, browserSession) {
		return this.owned(id, browserSession)?.state ?? "expired";
	}
	/** Synchronously consume the verified identity once. The app decides whether to issue a session. */
	consume(id, browserSession) {
		const attempt = this.owned(id, browserSession);
		if (!attempt?.wallet || attempt.state !== "verified") return null;
		const wallet = attempt.wallet;
		this.remove(id, attempt);
		return wallet;
	}
	cancel(id, browserSession) {
		const attempt = this.owned(id, browserSession);
		if (attempt) this.remove(id, attempt);
	}
};
const DID = /^did:vaultys:[0-9a-f]{40}$/;
const TOKEN = /^V[0-9]{16}$/;
const USER = /^[a-z_][a-z0-9_-]{0,31}$/;
const PURPOSES = {
	sddm: "login",
	"omarchy-login": "login",
	"omarchy-lock-password": "unlock"
};
const CODE_LIFETIME_MS = 9e4;
const ENROLLMENT_LIFETIME_MS = 3e5;
const ENROLLMENT_TOKEN = /^E[0-9]{16}$/;
const RUN_DIR = "/run/vaultys-omarchy";
const assetTypes = {
	html: "text/html",
	js: "text/javascript",
	css: "text/css"
};
function canonicalDid(value) {
	const input = value.trim().toLowerCase();
	const did = input.startsWith("did:") ? input : `did:vaultys:${input.replace(/\s/g, "")}`;
	if (!DID.test(did)) throw new Error("Enter the full VaultysID DID or all 10 fingerprint groups");
	return did;
}
async function body(request, max = 256e3) {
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
const makeCode = (prefix) => prefix + randomInt(1e8).toString().padStart(8, "0") + randomInt(1e8).toString().padStart(8, "0");
const now = () => performance.now();
function createBroker({ identity, username, expectedDid = null, allowedIds, approvalThreshold = 1, key, webDir, peerHost, nativeKeys, bleFactory = (options) => new BleChannel({
	...options,
	cipher: import_node.CryptoChannel
}), origin = "http://localhost:46731", machineName = hostname().replace(/[^a-zA-Z0-9.-]/g, "").slice(0, 24) }) {
	if (!USER.test(username) || [
		"root",
		"vaultys-qr",
		"vaultys-broker"
	].includes(username)) throw new Error("Invalid local account");
	if (expectedDid !== null && !DID.test(expectedDid) || !/^[0-9a-f]{64}$/.test(key)) throw new Error("Invalid enrollment or kiosk key");
	const ids = allowedIds === void 0 ? expectedDid ? [expectedDid] : [] : Array.isArray(allowedIds) ? allowedIds.map((entry) => typeof entry === "string" ? entry : entry?.did) : null;
	if (!ids || ids.some((did) => typeof did !== "string" || !DID.test(did)) || new Set(ids).size !== ids.length || !Number.isSafeInteger(approvalThreshold) || approvalThreshold < 1 || approvalThreshold > Math.max(1, ids.length)) throw new Error("Invalid allowed identities or approval threshold");
	const allowed = new Set(ids);
	const enrolled = allowed.size > 0;
	const app = identity.toVersion(1);
	const actions = {
		login: "Sign in",
		unlock: "Unlock",
		enroll: "Enroll VaultysID"
	};
	const label = (purpose) => `Omarchy ${machineName} · ${actions[purpose]} · ${username}`;
	const peers = Object.fromEntries(Object.keys(actions).map((purpose) => [purpose, new WalletAuthServer({
		origin,
		allowLocalhost: true,
		identity: app,
		name: label(purpose),
		peerHost,
		maxAttempts: 1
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
	const available = (purpose) => purpose === "enroll" ? canEnroll() : enrolled && now() >= enrollmentUntil;
	const progress = (session) => ({
		approvals: session.approvals.size,
		required: approvalThreshold
	});
	function acceptWallet(current, wallet) {
		if (current.purpose !== "enroll" && !allowed.has(wallet.did)) throw new Error("Wallet is not allowed");
		current.wallet = wallet;
	}
	const modes = [
		"peerjs",
		"airgap",
		"ble"
	];
	let bleClosing = Promise.resolve();
	function clearAttempt() {
		if (attempt?.ble) {
			clearTimeout(attempt.bleTimer);
			const attemptBle = attempt.ble;
			const closing = Promise.resolve().then(() => attemptBle.close()).catch(() => {});
			bleClosing = Promise.all([bleClosing, closing]).then(() => {});
		}
		if (attempt?.peer) peers[attempt.purpose].cancel(attempt.peer.id, attempt.id);
		attempt = void 0;
	}
	function activeAttempt() {
		if (attempt && (now() >= attempt.deadline || attempt.screen && activeScreen() !== attempt.screen)) clearAttempt();
		return attempt;
	}
	function issueCode(current) {
		if (activeAttempt() !== current) throw new Error("Approval expired");
		return grant = {
			code: makeCode("V"),
			purpose: current.purpose,
			deadline: now() + (current.screen ? 8e3 : CODE_LIFETIME_MS)
		};
	}
	function activeScreen() {
		if (screen && (now() > screen.deadline || now() - screen.seen > 8e3)) screen = void 0;
		return screen;
	}
	async function pollScreen(request, response) {
		const { purpose, mode } = JSON.parse(await body(request, 4096));
		if (!nativeKeys || !Object.hasOwn(actions, purpose) || request.headers.authorization !== `Bearer ${nativeKeys[purpose]}`) return send(response, 403, { error: "Screen authorization required" });
		if (!available(purpose)) return send(response, 200, { state: "unavailable" });
		if (mode && !modes.includes(mode)) return send(response, 400, { error: "Unknown approval mode" });
		let entry = activeScreen();
		if (entry?.state === "approved" && !entry.result) entry = void 0;
		if (!entry || entry.purpose !== purpose || mode && (mode !== entry.mode || entry.state === "failed")) entry = screen = {
			id: nonce(),
			purpose,
			mode: mode || "peerjs",
			state: "waiting",
			deadline: now() + 3e5,
			seen: now(),
			approvals: /* @__PURE__ */ new Set()
		};
		entry.seen = now();
		if (entry.result) {
			const result = entry.result;
			entry.result = void 0;
			return send(response, 200, {
				state: "approved",
				...result
			});
		}
		return send(response, 200, {
			state: entry.state,
			id: entry.id,
			mode: entry.mode,
			frame: entry.frame ? `data:image/png;base64,${entry.frame.png.toString("base64")}` : "",
			cameraReady: entry.cameraReady,
			framesRead: entry.framesRead,
			airgapStage: entry.airgapStage,
			bleState: entry.bleState,
			invitation: purpose === "enroll" ? entry.invitation : void 0,
			...purpose !== "enroll" ? {
				...progress(entry),
				duplicate: Boolean(entry.duplicate)
			} : {}
		});
	}
	function redeem(request) {
		const purpose = typeof request?.service === "string" && Object.hasOwn(PURPOSES, request.service) ? PURPOSES[request.service] : void 0;
		if (!grant || !purpose || request.user !== username || grant.purpose !== purpose || typeof request.code !== "string" || !TOKEN.test(request.code)) return false;
		if (now() >= grant.deadline) {
			grant = void 0;
			return false;
		}
		if (!timingSafeEqual(Buffer.from(request.code), Buffer.from(grant.code))) return false;
		grant = void 0;
		return true;
	}
	function lineServer(respond) {
		const server = createServer$1((socket) => {
			socket.setTimeout(1500, () => socket.destroy());
			const deadline = setTimeout(() => socket.destroy(), 2e3);
			socket.on("close", () => clearTimeout(deadline));
			socket.on("error", () => socket.destroy());
			let line = "";
			socket.on("data", (chunk) => {
				line += chunk.toString("ascii");
				if (line.length > 256) return socket.destroy();
				const newline = line.indexOf("\n");
				if (newline < 0) return;
				let reply = "NO";
				try {
					if (newline === line.length - 1) reply = respond(line.slice(0, -1));
				} catch {}
				socket.removeAllListeners("data");
				socket.end(reply + "\n");
			});
		});
		server.maxConnections = 32;
		return server;
	}
	const pam = lineServer((line) => redeem(JSON.parse(line)) ? "OK" : "NO");
	const admin = lineServer((code) => {
		if (code === "begin-enrollment" || code === "end-enrollment") {
			enrollmentUntil = code === "begin-enrollment" ? now() + ENROLLMENT_LIFETIME_MS : 0;
			clearAttempt();
			screen = grant = enrollment = approvalSession = void 0;
			return "OK";
		}
		if (!canEnroll() || !enrollment || now() >= enrollment.deadline || !ENROLLMENT_TOKEN.test(code) || !timingSafeEqual(Buffer.from(code), Buffer.from(enrollment.code))) return "NO";
		const { did } = enrollment;
		enrollment = void 0;
		return did;
	});
	const http = createServer({
		requestTimeout: 5e3,
		headersTimeout: 5e3
	}, async (request, response) => {
		response.setHeader("Cache-Control", "no-store");
		response.setHeader("X-Content-Type-Options", "nosniff");
		response.setHeader("Referrer-Policy", "no-referrer");
		response.setHeader("Permissions-Policy", "camera=(self), microphone=()");
		response.setHeader("Content-Security-Policy", `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; media-src 'self' blob:; worker-src 'self' blob:; connect-src 'self' https://${relayHost} wss://${relayHost}; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`);
		try {
			if (request.headers.host !== host) return send(response, 403, { error: "Local connection required" });
			const path = new URL(request.url, origin).pathname;
			if (request.method === "GET") {
				const framePath = /^\/native\/frame\/([a-f0-9]{64})$/.exec(path);
				if (framePath) {
					const entry = activeScreen();
					const frame = [entry?.frame, entry?.previousFrame].find((candidate) => candidate?.id === framePath[1]);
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
				if (!nativeKeys || !Object.hasOwn(actions, purpose) || request.headers.authorization !== `Bearer ${nativeKeys[purpose]}`) return send(response, 403, { error: "Screen authorization required" });
				const entry = activeScreen();
				if (entry?.id === id && entry.purpose === purpose) {
					if (attempt?.screen === entry) clearAttempt();
					screen = grant = void 0;
				}
				return send(response, 200, {});
			}
			if (request.method !== "POST" || request.headers.origin !== origin) return send(response, 403, { error: "Local browser required" });
			const relay = /^\/api\/auth\/connect\/([a-f0-9]{64})$/.exec(path);
			if (relay) {
				const frame = await body(request);
				const current = activeAttempt();
				if (current?.peer?.peer?.endpoint !== path) return send(response, 404, "");
				return send(response, 200, await peers[current.purpose].walletFrame(relay[1], frame), "text/plain");
			}
			if (request.headers.authorization !== `Bearer ${key}`) return send(response, 403, { error: "Open the VaultysID approval console" });
			const data = JSON.parse(await body(request));
			if (path === "/api/info") return send(response, 200, {
				username,
				machineName,
				enrolled,
				required: approvalThreshold,
				allowedCount: allowed.size
			});
			if (path === "/api/native/work") {
				const entry = activeScreen();
				return send(response, 200, entry && ["waiting", "running"].includes(entry.state) ? {
					id: entry.id,
					purpose: entry.purpose,
					mode: entry.mode
				} : {});
			}
			if (path === "/api/native/report") {
				const entry = activeScreen();
				if (!entry || data.screen !== entry.id) return send(response, 409, {});
				if (entry.state === "approved") return send(response, 200, {});
				if (data.failed) {
					entry.state = "failed";
					entry.frame = entry.previousFrame = void 0;
				} else {
					if (typeof data.cameraReady === "boolean") entry.cameraReady = data.cameraReady;
					if (Number.isSafeInteger(data.framesRead) && data.framesRead >= 0) entry.framesRead = data.framesRead;
					if ([
						"receiving-request",
						"waiting-signature",
						"verified"
					].includes(data.airgapStage)) entry.airgapStage = data.airgapStage;
					if (typeof data.frame === "string" && /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(data.frame)) {
						const png = Buffer.from(data.frame.slice(22), "base64");
						if (png.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") throw new Error("Invalid QR frame");
						entry.previousFrame = entry.frame;
						entry.frame = {
							id: nonce(),
							png
						};
					}
					if (entry.purpose === "enroll" && typeof data.invitation === "string") entry.invitation = data.invitation;
				}
				return send(response, 200, {});
			}
			if (path === "/api/start") {
				if (!modes.includes(data.mode) || !Object.hasOwn(actions, data.purpose)) throw new Error("Unknown approval mode");
				if (!available(data.purpose)) return send(response, 409, { error: "This action is unavailable in the current enrollment state." });
				const entry = activeScreen();
				if (nativeKeys && (!entry || data.screen !== entry.id || data.purpose !== entry.purpose || data.mode !== entry.mode || !["waiting", "running"].includes(entry.state))) return send(response, 409, {});
				clearAttempt();
				grant = enrollment = void 0;
				const { mode, purpose } = data;
				const ttl = mode === "peerjs" ? 12e4 : 3e5;
				let session;
				if (purpose !== "enroll") {
					if (nativeKeys) session = entry;
					else if (data.session) {
						if (!approvalSession || data.session !== approvalSession.id || approvalSession.purpose !== purpose || now() >= approvalSession.deadline) return send(response, 409, { error: "Approval session expired" });
						session = approvalSession;
					} else session = approvalSession = {
						id: nonce(),
						purpose,
						approvals: /* @__PURE__ */ new Set(),
						deadline: now() + 3e5
					};
				}
				const current = {
					id: nonce(),
					purpose,
					mode,
					deadline: Math.min(now() + ttl, session?.deadline ?? Infinity),
					session
				};
				if (nativeKeys) {
					current.screen = entry;
					entry.state = "running";
				}
				attempt = current;
				const expected = purpose !== "enroll" && allowed.size === 1 ? ids[0] : void 0;
				if (mode === "peerjs") {
					const peer = await peers[purpose].start({
						mode,
						browserSession: current.id,
						expectedDid: expected
					});
					if (attempt !== current) {
						peers[purpose].cancel(peer.id, current.id);
						throw new Error("Approval superseded");
					}
					current.peer = peer;
					return send(response, 200, {
						id: current.id,
						ttl,
						url: peer.url,
						peer: peer.peer
					});
				}
				current.exchange = new WalletExchange(app, ttl, expected);
				if (mode === "ble") {
					const bluetoothKey = nonce();
					current.ble = bleFactory({
						key: bluetoothKey,
						onState: (state) => {
							current.bleState = state;
							if (current.screen) current.screen.bleState = state;
						}
					});
					current.bleTimer = setTimeout(() => {
						if (attempt === current) clearAttempt();
					}, Math.max(0, current.deadline - now()));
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
							const closing = current.ble.close().catch(() => {});
							bleClosing = Promise.all([bleClosing, closing]).then(() => {});
							await closing;
						}
					})();
					const invitation = addAppIdentity(`vaultys://ble?key=${bluetoothKey}`, app, label(purpose));
					return send(response, 200, {
						id: current.id,
						ttl,
						invitation
					});
				}
				const invitation = addAppIdentity("vaultys://airgap", app, label(purpose));
				return send(response, 200, {
					id: current.id,
					ttl,
					invitation
				});
			}
			if (path === "/api/clear") {
				clearAttempt();
				grant = enrollment = approvalSession = void 0;
				screen = void 0;
				return send(response, 200, {});
			}
			if (path === "/api/cancel") {
				if (attempt?.id === data.id) {
					if (attempt.session === approvalSession) approvalSession = void 0;
					clearAttempt();
				}
				return send(response, 200, {});
			}
			const current = activeAttempt();
			if (!current || current.id !== data.id) return send(response, 409, { error: "Approval expired" });
			if (path === "/api/status" && current.ble) return send(response, 200, {
				state: current.wallet ? "verified" : current.bleError ? "refused" : "waiting",
				transport: current.bleState
			});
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
					return send(response, 200, {
						reply: result.reply && Buffer.from(result.reply).toString("base64"),
						verified: Boolean(current.wallet)
					});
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
							current.screen.frame = current.screen.previousFrame = void 0;
						}
						clearAttempt();
						return send(response, 200, {
							pending: true,
							session: session.id,
							duplicate,
							...progress(session)
						});
					}
				}
				if (current.screen) {
					const entry = current.screen;
					entry.result = current.purpose === "enroll" ? { did: current.wallet.did } : {
						response: issueCode(current).code,
						username
					};
					entry.state = "approved";
					entry.frame = entry.previousFrame = void 0;
					clearAttempt();
					return send(response, 200, {});
				}
				if (current.purpose === "enroll") {
					const { did } = current.wallet;
					if (!DID.test(did)) throw new Error("Invalid wallet DID");
					enrollment = {
						code: makeCode("E"),
						did,
						deadline: now() + ENROLLMENT_LIFETIME_MS
					};
					clearAttempt();
					return send(response, 200, {
						code: enrollment.code,
						did,
						seconds: ENROLLMENT_LIFETIME_MS / 1e3
					});
				}
				const { code } = issueCode(current);
				approvalSession = void 0;
				clearAttempt();
				return send(response, 200, {
					code,
					seconds: CODE_LIFETIME_MS / 1e3
				});
			}
			return send(response, 409, { error: "Approval is unavailable" });
		} catch {
			if (!response.headersSent) return send(response, 400, { error: "VaultysID could not complete the request. Check the enrolled identity and try again." });
			response.destroy();
		}
	});
	http.setTimeout(5e3, (socket) => socket.destroy());
	http.maxConnections = 32;
	return {
		http,
		pam,
		admin
	};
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
		socket.setTimeout(2e3, () => socket.destroy(/* @__PURE__ */ new Error("Enrollment broker timed out")));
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
		socket.setTimeout(2e3, () => socket.destroy(/* @__PURE__ */ new Error("Enrollment broker timed out")));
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
		if (![
			"login",
			"unlock",
			"enroll"
		].every((purpose) => /^[0-9a-f]{64}$/.test(nativeKeys[purpose]))) throw new Error("Invalid screen keys");
	} catch (error) {
		if (error.code !== "ENOENT") throw error;
	}
	const keyPath = "/var/lib/vaultys-omarchy/machine.key";
	let secret;
	try {
		secret = (await readFile(keyPath, "utf8")).trim();
	} catch (error) {
		if (error.code !== "ENOENT") throw error;
		secret = (await import_node.VaultysId.generateMachine("ed25519")).getSecret("base64");
		await writeFile(keyPath, secret, {
			mode: 384,
			flag: "wx"
		});
	}
	const { http, pam, admin } = createBroker({
		identity: import_node.VaultysId.fromSecret(secret, "base64"),
		username,
		expectedDid,
		allowedIds,
		approvalThreshold,
		key,
		peerHost,
		nativeKeys,
		webDir: "/usr/local/lib/vaultys-omarchy/web"
	});
	const pamSocket = join(RUN_DIR, "pam.sock");
	const adminSocket = join(RUN_DIR, "enroll.sock");
	admin.listen(adminSocket, async () => {
		await chmod(adminSocket, 384);
		pam.listen(pamSocket, async () => {
			await chmod(pamSocket, 438);
			if (nativeKeys) {
				if (Number(process.env.LISTEN_PID) !== process.pid || process.env.LISTEN_FDS !== "1") throw new Error("Start VaultysID with its systemd socket");
				http.listen({ fd: 3 });
			} else http.listen(46731, "127.0.0.1");
		});
	});
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
export { canonicalDid, createBroker };
