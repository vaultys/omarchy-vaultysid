import { t as require_node } from "./chunks/vendor-D1V1v8Kf.mjs";
import { t as BleChannel } from "./chunks/ble-transport-Cgcr8c80.mjs";
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes, randomUUID } from "node:crypto";
import { mkdtemp, open, rm, statfs, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { spawn } from "node:child_process";
var import_node = require_node();
const SERVICE = "luks-boot";
const DOMAIN = "vaultys-omarchy-luks-v1";
const DID = /^did:vaultys:[0-9a-f]{40}$/;
const LUKS_UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const KEY = /^[0-9a-f]{64}$/;
const didOf = (identity) => import_node.VaultysId.fromId(identity.id).toVersion(1).did;
function makeBootInvitation(machine, volume, key) {
	if (!LUKS_UUID.test(volume) || !KEY.test(key)) throw new Error("Invalid LUKS invitation");
	const url = new URL("vaultys://ble");
	url.search = new URLSearchParams({
		key,
		protocol: "p2p",
		service: "prf",
		purpose: SERVICE,
		appid: "Omarchy disk unlock | updated WalletID required",
		v: "1",
		id: machine.toVersion(1).id.toString("base64"),
		name: "Omarchy disk unlock",
		volume
	});
	return url.href;
}
async function requestBootPrf(channel, machine, walletDid, volume) {
	if (!DID.test(walletDid) || !LUKS_UUID.test(volume)) throw new Error("Invalid disk enrollment");
	const handshake = new import_node.Challenger(machine, 3e5);
	const hello = await channel.receive();
	const offer = import_node.Challenger.deserializeCertificate(hello);
	if (offer.protocol === "p2p" && offer.service === "prf") throw new Error("This WalletID build does not support LUKS unlock. Install the patched native wallet and scan a fresh QR.");
	if (offer.protocol !== "p2p" || offer.service !== SERVICE || offer.version !== 1 || !offer.pk1 || didOf(import_node.VaultysId.fromId(offer.pk1)) !== walletDid) throw new Error("Unexpected boot wallet");
	const attempt = randomBytes(32).toString("hex");
	await handshake.update(hello, {
		volume,
		attempt
	});
	await channel.send(handshake.getCertificate());
	await handshake.update(await channel.receive());
	if (!handshake.isComplete()) throw new Error("Incomplete boot approval");
	const wallet = handshake.getContactId();
	if (didOf(wallet) !== walletDid) throw new Error("Unexpected boot wallet");
	const sealed = await channel.receive();
	const payload = JSON.parse(await machine.decrypt(sealed.toString("utf8"), wallet.id));
	if (payload?.volume !== volume || payload.attempt !== attempt || !KEY.test(payload.prf)) throw new Error("Invalid boot approval");
	return Buffer.from(payload.prf, "hex");
}
function useWrappingKey(prf, volume, fn) {
	if (prf.length !== 32 || !LUKS_UUID.test(volume)) throw new Error("Invalid key derivation context");
	const key = Buffer.from(hkdfSync("sha256", prf, Buffer.from(volume), Buffer.from(DOMAIN), 32));
	try {
		return fn(key);
	} finally {
		key.fill(0);
	}
}
function wrapSlotKey(prf, volume, slotKey) {
	if (slotKey.length !== 32) throw new Error("Invalid LUKS slot key");
	return useWrappingKey(prf, volume, (key) => {
		const iv = randomBytes(12);
		const cipher = createCipheriv("aes-256-gcm", key, iv);
		const ciphertext = Buffer.concat([cipher.update(slotKey), cipher.final()]);
		return Buffer.concat([
			iv,
			ciphertext,
			cipher.getAuthTag()
		]).toString("hex");
	});
}
function unwrapSlotKey(prf, volume, envelope) {
	if (typeof envelope !== "string" || !/^[0-9a-f]{120}$/.test(envelope)) throw new Error("Invalid LUKS key envelope");
	const bytes = Buffer.from(envelope, "hex");
	return useWrappingKey(prf, volume, (key) => {
		const cipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
		cipher.setAuthTag(bytes.subarray(44));
		const plaintext = cipher.update(bytes.subarray(12, 44));
		try {
			cipher.final();
			return plaintext;
		} catch (error) {
			plaintext.fill(0);
			throw error;
		}
	});
}
function run(path, args, input) {
	return new Promise((resolve, reject) => {
		const child = spawn(path, args, { stdio: [
			input ? "pipe" : "ignore",
			"inherit",
			"inherit"
		] });
		child.on("error", reject);
		child.on("close", (code) => code === 0 ? resolve() : reject(/* @__PURE__ */ new Error(`${path} failed`)));
		if (input) {
			child.stdin.on("error", reject);
			child.stdin.end(input);
		}
	});
}
async function scan(machine, wallet, volume, instruction, signal) {
	const key = randomBytes(32).toString("hex");
	const channel = new BleChannel({
		key,
		cipher: import_node.CryptoChannel
	});
	const cancel = () => {
		channel.close();
	};
	signal.addEventListener("abort", cancel, { once: true });
	try {
		signal.throwIfAborted();
		await channel.start();
		console.log(instruction);
		await run("/usr/bin/qrencode", [
			"-t",
			"ANSIUTF8",
			"-m",
			"3",
			"-o",
			"-"
		], makeBootInvitation(machine, volume, key));
		return await requestBootPrf(channel, machine, wallet, volume);
	} finally {
		signal.removeEventListener("abort", cancel);
		await channel.close();
	}
}
async function testDisposableLuks(getPrf, cryptsetupPath = "/usr/bin/cryptsetup") {
	const cryptsetup = (args, input) => run(cryptsetupPath, args, input);
	const test = (image, key) => cryptsetup([
		"open",
		"--type",
		"luks2",
		"--test-passphrase",
		"--key-file=-",
		image
	], key);
	const volume = randomUUID();
	const recoveryKey = randomBytes(32);
	const slotKey = randomBytes(32);
	const directory = await mkdtemp(join(tmpdir(), "vaultys-luks-"));
	let ram;
	try {
		if ((await statfs("/dev/shm")).type !== 16914836) throw new Error("The pilot requires tmpfs at /dev/shm");
		ram = await mkdtemp("/dev/shm/vaultys-luks-");
		const image = join(directory, "disk.img");
		const recoveryFile = join(ram, "recovery.key");
		const file = await open(image, "wx", 384);
		try {
			await file.truncate(33554432);
		} finally {
			await file.close();
		}
		await cryptsetup([
			"luksFormat",
			"--type",
			"luks2",
			"--batch-mode",
			"--uuid",
			volume,
			"--key-file=-",
			image
		], recoveryKey);
		await test(image, recoveryKey);
		const enrollmentPrf = await getPrf(volume, "Scan to enroll your VaultysID on the disposable disk.");
		let envelope;
		try {
			envelope = wrapSlotKey(enrollmentPrf, volume, slotKey);
		} finally {
			enrollmentPrf.fill(0);
		}
		await writeFile(recoveryFile, recoveryKey, {
			flag: "wx",
			mode: 384
		});
		try {
			await cryptsetup([
				"luksAddKey",
				"--key-file",
				recoveryFile,
				"--new-keyfile=-",
				image
			], slotKey);
		} finally {
			slotKey.fill(0);
			await rm(recoveryFile, { force: true });
		}
		const bootPrf = await getPrf(volume, "Scan the new QR to verify disk unlock.");
		try {
			const unlocked = unwrapSlotKey(bootPrf, volume, envelope);
			try {
				await test(image, unlocked);
			} finally {
				unlocked.fill(0);
			}
		} finally {
			bootPrf.fill(0);
		}
		await test(image, recoveryKey);
		console.log("Both the VaultysID keyslot and the original recovery key unlocked the disposable LUKS2 image.");
	} finally {
		recoveryKey.fill(0);
		slotKey.fill(0);
		await Promise.all([rm(directory, {
			recursive: true,
			force: true
		}), ram && rm(ram, {
			recursive: true,
			force: true
		})]);
	}
}
async function main(wallet) {
	if (process.platform !== "linux" || process.argv.length !== 3 || !/^did:vaultys:[0-9a-f]{40}$/.test(wallet)) {
		console.error("On Omarchy, run: node dist/luks-pilot.mjs did:vaultys:<40 lowercase hex digits>");
		process.exitCode = 1;
		return;
	}
	const controller = new AbortController();
	const stop = () => controller.abort();
	for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, stop);
	try {
		const machine = await import_node.VaultysId.generateMachine("ed25519");
		await testDisposableLuks((volume, instruction) => scan(machine, wallet, volume, instruction, controller.signal));
	} catch (error) {
		console.error(controller.signal.aborted ? "LUKS pilot cancelled." : `LUKS pilot stopped: ${error.message}`);
		process.exitCode = 1;
	} finally {
		for (const signal of ["SIGINT", "SIGTERM"]) process.removeListener(signal, stop);
	}
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv[2]);
export { testDisposableLuks };
