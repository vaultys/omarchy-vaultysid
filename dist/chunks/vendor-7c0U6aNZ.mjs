import { t as __commonJSMin } from "./rolldown-runtime-TCK6c26A.mjs";
import { t as require_dist_cjs } from "./vendor-m9dAjZ7B.mjs";
import { o as require_nacl_fast } from "./vendor-CONma5yo.mjs";
import { t as require_buffer } from "./vendor-CgVuYP4d.mjs";
import { a as require_SoftCredentials, n as require_platform, s as require_crypto } from "./vendor-CgZ8UFid.mjs";
import { a as require_DeprecatedKeyManager, i as require_KeyManager, n as require_MemoryChannel, r as require_VaultysId, t as require_MemoryStorage } from "./vendor-NCxodiWe.mjs";
import { t as require_node } from "./vendor-D1V1v8Kf.mjs";
var require_Challenger = /* @__PURE__ */ __commonJSMin(((exports, module, this$2) => {
	var __importDefault = this$2 && this$2.__importDefault || function(mod) {
		return mod && mod.__esModule ? mod : { "default": mod };
	};
	Object.defineProperty(exports, "__esModule", { value: true });
	const msgpack_1 = require_dist_cjs();
	const crypto_1 = require_crypto();
	const VaultysId_1 = __importDefault(require_VaultysId());
	const buffer_1 = require_buffer();
	const ERROR = -2;
	const UNINITIALISED = -1;
	const INIT = 0;
	const STEP1 = 1;
	const COMPLETE = 2;
	const writeString = (name, value) => buffer_1.Buffer.concat([
		buffer_1.Buffer.from([160 + name.length]),
		buffer_1.Buffer.from(name, "ascii"),
		buffer_1.Buffer.from([160 + value.length]),
		buffer_1.Buffer.from(value, "ascii")
	]);
	const writeBuffer = (name, value) => {
		const nameHeader = buffer_1.Buffer.concat([buffer_1.Buffer.from([160 + name.length]), buffer_1.Buffer.from(name, "ascii")]);
		let lengthHeader;
		if (value.length <= 65535) lengthHeader = buffer_1.Buffer.from([
			197,
			value.length >> 8 & 255,
			value.length & 255
		]);
		else lengthHeader = buffer_1.Buffer.from([
			198,
			value.length >> 24 & 255,
			value.length >> 16 & 255,
			value.length >> 8 & 255,
			value.length & 255
		]);
		return buffer_1.Buffer.concat([
			nameHeader,
			lengthHeader,
			value
		]);
	};
	const writeInt = (name, value) => {
		const start = buffer_1.Buffer.concat([buffer_1.Buffer.from([160 + name.length]), buffer_1.Buffer.from(name, "ascii")]);
		let end;
		if (value >= 0 && value <= 127) end = buffer_1.Buffer.from([value]);
		else if (value < 0 && value >= -32) end = buffer_1.Buffer.from([value]);
		else if (value > 0 && value <= 255) end = buffer_1.Buffer.from([204, value]);
		else if (value >= -128 && value <= 127) end = buffer_1.Buffer.from([208, value]);
		else if (value > 0 && value <= 65535) end = buffer_1.Buffer.from([
			205,
			value >>> 8,
			value
		]);
		else if (value >= -32768 && value <= 32767) end = buffer_1.Buffer.from([
			209,
			value >>> 8,
			value
		]);
		else if (value > 0 && value <= 4294967295) end = buffer_1.Buffer.from([
			206,
			value >>> 24,
			value >>> 16,
			value >>> 8,
			value
		]);
		else if (value >= -2147483648 && value <= 2147483647) end = buffer_1.Buffer.from([
			210,
			value >>> 24,
			value >>> 16,
			value >>> 8,
			value
		]);
		else if (value > 0 && value <= 18446744073709551615n) {
			const hi = value / 2 ** 32;
			const lo = value % 2 ** 32;
			end = buffer_1.Buffer.from([
				211,
				hi >>> 24,
				hi >>> 16,
				hi >>> 8,
				hi,
				lo >>> 24,
				lo >>> 16,
				lo >>> 8,
				lo
			]);
		} else end = buffer_1.Buffer.from([0]);
		return buffer_1.Buffer.concat([start, end]);
	};
	const encode_v0 = ({ version, protocol, service, timestamp, pk1, pk2, nonce, metadata }) => {
		return buffer_1.Buffer.concat([
			buffer_1.Buffer.from([135]),
			writeString("protocol", protocol),
			writeString("service", service),
			writeInt("timestamp", timestamp),
			writeBuffer("pk1", pk1),
			writeBuffer("pk2", pk2),
			writeBuffer("nonce", nonce),
			buffer_1.Buffer.from([168]),
			buffer_1.Buffer.from("metadata", "ascii"),
			buffer_1.Buffer.from([128])
		]);
	};
	const encode_v0_full = ({ version, protocol, service, timestamp, pk1, pk2, nonce, sign1, sign2, metadata }) => {
		return buffer_1.Buffer.concat([
			buffer_1.Buffer.from([137]),
			writeString("protocol", protocol),
			writeString("service", service),
			writeInt("timestamp", timestamp),
			writeBuffer("pk1", pk1),
			writeBuffer("pk2", pk2),
			writeBuffer("nonce", nonce),
			writeBuffer("sign1", sign1),
			writeBuffer("sign2", sign2),
			buffer_1.Buffer.from([168]),
			buffer_1.Buffer.from("metadata", "ascii"),
			buffer_1.Buffer.from([128])
		]);
	};
	const deserialize = (challenge) => {
		const unpacked = (0, msgpack_1.decode)(buffer_1.Buffer.from(challenge));
		const state = {
			state: ERROR,
			error: ""
		};
		if (!unpacked.version) unpacked.version = 0;
		const result = {
			...unpacked,
			...state
		};
		try {
			if (!result.timestamp || !result.protocol || !result.service) {
				result.state = ERROR;
				result.error = "[ERROR] Challenge is missing values";
			} else if (!result.pk2 && !!result.pk1 && !result.sign1 && !result.sign2 && result.nonce?.length === 16) result.state = INIT;
			else if (!result.sign1 && result.nonce?.length === 32 && !!result.pk1 && !!result.pk2 && !!result.sign2) {
				result.state = STEP1;
				const id2 = VaultysId_1.default.fromId(result.pk2);
				const challenge = serializeUnsigned(result);
				if (!id2.verifyChallenge(challenge, result.sign2, true) && !id2.verifyChallenge_v0(challenge, result.sign2, true, result.pk2)) {
					result.state = ERROR;
					result.error = "[STEP1] failed the verification of pk2";
				}
			} else if (!!result.sign1 && result.nonce?.length === 32 && !!result.pk1 && !!result.pk2 && !!result.sign2) {
				result.state = COMPLETE;
				const id1 = VaultysId_1.default.fromId(result.pk1);
				const id2 = VaultysId_1.default.fromId(result.pk2);
				if (id1.version !== unpacked.version || id2.version !== unpacked.version) {
					result.state = ERROR;
					result.error = "[COMPLETE] pk1 and pk2 are using different serialization version";
				}
				const challenge = serializeUnsigned(result);
				if (!id2.verifyChallenge(challenge, result.sign2, true) && !id2.verifyChallenge_v0(challenge, result.sign2, true, result.pk2)) {
					result.state = ERROR;
					result.error = "[COMPLETE] failed the verification of pk2";
				}
				if (!id1.verifyChallenge(challenge, result.sign1, true) && !id1.verifyChallenge_v0(challenge, result.sign1, true, result.pk1)) {
					result.state = ERROR;
					result.error = "[COMPLETE] failed the verification of pk1";
				}
			}
		} catch (error) {
			result.error = "[" + result.state + " -> ERROR] " + error;
			result.state = ERROR;
			throw error;
		}
		return result;
	};
	const serialize = (data) => {
		if (data.state == INIT) {
			const { version, protocol, service, timestamp, pk1, nonce, metadata } = data;
			const picked = {
				version,
				protocol,
				service,
				timestamp,
				pk1,
				nonce,
				metadata
			};
			const encoded = (0, msgpack_1.encode)(picked);
			return buffer_1.Buffer.from(encoded);
		}
		if (data.state == STEP1) {
			const { version, protocol, service, timestamp, pk1, pk2, nonce, sign2, metadata } = data;
			const picked = {
				version,
				protocol,
				service,
				timestamp,
				pk1,
				pk2,
				nonce,
				sign2,
				metadata
			};
			const encoded = (0, msgpack_1.encode)(picked);
			return buffer_1.Buffer.from(encoded);
		}
		if (data.state == COMPLETE) {
			const { version, protocol, service, timestamp, pk1, pk2, nonce, sign1, sign2, metadata } = data;
			const picked = {
				version,
				protocol,
				service,
				timestamp,
				pk1,
				pk2,
				nonce,
				sign1,
				sign2,
				metadata
			};
			const encoded = (0, msgpack_1.encode)(picked);
			return buffer_1.Buffer.from(encoded);
		}
		return null;
	};
	const serializeUnsigned = (challenge) => {
		const { version, protocol, service, timestamp, pk1, pk2, nonce, metadata } = challenge;
		const picked = {
			version,
			protocol,
			service,
			timestamp,
			pk1,
			pk2,
			nonce,
			metadata
		};
		return version === 0 ? encode_v0(picked) : buffer_1.Buffer.from((0, msgpack_1.encode)(picked));
	};
	const isLive = (challenge, liveliness, time = Date.now()) => {
		return challenge.timestamp > time - liveliness && challenge.timestamp < time + liveliness;
	};
	var Challenger = class Challenger {
		constructor(vaultysId, liveliness = 6e4) {
			this.version = 0;
			this.state = UNINITIALISED;
			this.vaultysId = VaultysId_1.default.fromSecret(vaultysId.getSecret());
			this.liveliness = liveliness;
		}
		static async verifyCertificate(certificate) {
			return deserialize(certificate).state === COMPLETE;
		}
		static async fromCertificate(certificate, liveliness) {
			const deser = deserialize(certificate);
			if (!deser.version) deser.version = 0;
			if (deser.state === INIT) {
				const challenger = new Challenger(VaultysId_1.default.fromId(deser.pk1).toVersion(deser.version), liveliness);
				challenger.challenge = deser;
				challenger.mykey = deser.pk1;
				challenger.state = INIT;
			} else if (deser.state === STEP1) {
				const challenger = new Challenger(VaultysId_1.default.fromId(deser.pk2).toVersion(deser.version), liveliness);
				challenger.challenge = deser;
				challenger.mykey = deser.pk2;
				challenger.hisKey = deser.pk1;
				challenger.state = STEP1;
				return challenger;
			}
		}
		async setChallenge(challengeString) {
			if (this.state !== UNINITIALISED) {
				this.state = ERROR;
				throw new Error("Challenger already initialised, can't reset the state");
			}
			this.challenge = deserialize(challengeString);
			this.version = this.challenge.version;
			if (!isLive(this.challenge, this.liveliness)) {
				this.state = ERROR;
				this.challenge.error = "challenge timestamp failed the liveliness at first signature";
				throw new Error(this.challenge.error);
			}
			if (this.challenge.state === ERROR) {
				this.state = ERROR;
				throw new Error(this.challenge.error);
			} else if (this.challenge.state === INIT) {
				this.mykey = this.vaultysId.id;
				this.challenge.pk2 = this.mykey;
				this.hisKey = this.challenge.pk1;
				this.challenge.nonce = buffer_1.Buffer.concat([this.challenge.nonce || /* @__PURE__ */ new Uint8Array(), (0, crypto_1.randomBytes)(16)]);
				const serialized = this.getUnsignedChallenge();
				if (!serialized) throw new Error("Error processing Challenge");
				this.challenge.sign2 = this.version === 0 ? await this.vaultysId.signChallenge_v0(serialized, this.mykey) : await this.vaultysId.signChallenge(serialized);
				this.challenge.state = this.state = STEP1;
			} else if (this.challenge.state === COMPLETE) {
				this.mykey = this.vaultysId.id;
				if (!this.challenge.pk1?.equals(this.mykey) && !this.challenge.pk1?.equals(this.mykey)) {
					this.state = ERROR;
					throw new Error("Can't link the vaultys id to this challenge");
				} else this.state = COMPLETE;
			} else throw new Error("Challenge is from a protocol already launched, this is completely unsafe");
		}
		getContext() {
			return {
				protocol: this.challenge?.protocol,
				service: this.challenge?.service,
				metadata: this.challenge?.metadata
			};
		}
		createChallenge(protocol, service, version = 0, metadata) {
			this.version = version;
			if (this.state == UNINITIALISED) {
				this.mykey = this.vaultysId.toVersion(version).id;
				this.challenge = {
					version,
					protocol,
					service,
					metadata: metadata ? { pk1: metadata } : {},
					timestamp: Date.now(),
					pk1: this.mykey,
					nonce: (0, crypto_1.randomBytes)(16),
					state: INIT
				};
				this.state = INIT;
			} else {
				this.state = ERROR;
				throw new Error("Challenger already initialised, can't reset the state");
			}
		}
		getCertificate() {
			if (!this.challenge) return buffer_1.Buffer.from([]);
			return serialize(this.challenge) || buffer_1.Buffer.from([]);
		}
		getUnsignedChallenge() {
			return serializeUnsigned(this.challenge);
		}
		getContactDid() {
			if (!this.hisKey) return null;
			return VaultysId_1.default.fromId(this.hisKey).did;
		}
		getContactId() {
			if (this.isComplete()) return VaultysId_1.default.fromId(this.hisKey, this.getCertificate() || void 0);
			else throw new Error("The challenge is not COMPLETE, it is unsafe to get the Contact ID before");
		}
		static fromString(vaultysId, challengeString) {
			const challenger = new Challenger(vaultysId);
			challenger.setChallenge(challengeString);
			return challenger;
		}
		hasFailed() {
			return this.state == ERROR;
		}
		isComplete() {
			return this.state == COMPLETE;
		}
		async init(challenge) {
			if (this.state !== UNINITIALISED) throw new Error("Can't init INITIALISED challenge");
			const tempchallenge = deserialize(challenge);
			this.version = tempchallenge.version = tempchallenge.version ? 1 : 0;
			this.vaultysId.toVersion(this.version);
			if (tempchallenge.state === INIT) {
				if (tempchallenge.pk2?.toString("base64") !== this.vaultysId.id.toString("base64")) {
					this.state = ERROR;
					throw new Error("challenge is not corresponding to the right id");
				}
				this.challenge = tempchallenge;
				this.version = tempchallenge.version;
				this.mykey = this.challenge.pk2 = this.vaultysId.id;
				this.hisKey = this.challenge.pk1;
				this.challenge.state = this.state = INIT;
				return;
			}
			if (tempchallenge.state === STEP1) {
				if (tempchallenge.pk2?.toString("base64") !== this.vaultysId.id.toString("base64")) {
					this.state = ERROR;
					throw new Error("challenge is not corresponding to the right id");
				}
				this.challenge = tempchallenge;
				this.version = tempchallenge.version;
				this.mykey = this.challenge.pk2;
				this.hisKey = this.challenge.pk1;
				this.state = this.challenge.state = STEP1;
				return;
			}
		}
		async update(challenge, metadata) {
			if (this.state === ERROR) throw new Error("Can't update errorneous challenge");
			else if (this.state === COMPLETE) throw new Error("Can't update COMPLETE challenge");
			else {
				const tempchallenge = deserialize(challenge);
				if (!tempchallenge) {
					this.state = ERROR;
					throw new Error("Can't read the new incoming challenge");
				}
				if (tempchallenge.state === ERROR) {
					this.state = ERROR;
					throw new Error(tempchallenge.error);
				}
				if (!isLive(tempchallenge, this.liveliness)) {
					this.state = ERROR;
					throw new Error("challenge timestamp failed the liveliness");
				}
				this.version = tempchallenge.version;
				this.vaultysId.toVersion(this.version);
				if (this.state === UNINITIALISED && tempchallenge.state === INIT) {
					if (tempchallenge.metadata.pk2) {
						this.state = ERROR;
						throw new Error("Metadata is malformed: pk2 is already set");
					}
					this.challenge = tempchallenge;
					this.mykey = this.challenge.pk2 = this.vaultysId.id;
					this.hisKey = this.challenge.pk1;
					if (metadata) this.challenge.metadata.pk2 = metadata;
					this.challenge.nonce = buffer_1.Buffer.concat([this.challenge.nonce, (0, crypto_1.randomBytes)(16)]);
					const serialized = this.getUnsignedChallenge();
					this.challenge.sign2 = this.version === 0 ? await this.vaultysId.signChallenge_v0(serialized, this.mykey) : await this.vaultysId.signChallenge(serialized);
					this.challenge.state = this.state = STEP1;
					return;
				}
				if (this.state === UNINITIALISED && tempchallenge.state === STEP1) {
					if (tempchallenge.pk1?.toString("base64") !== this.vaultysId.id.toString("base64")) {
						this.state = ERROR;
						throw new Error("challenge is not corresponding to the right id");
					}
					const serialized = serializeUnsigned(tempchallenge);
					tempchallenge.sign1 = this.version === 0 ? await this.vaultysId.signChallenge_v0(serialized, tempchallenge.pk1) : await this.vaultysId.signChallenge(serialized);
					this.challenge = tempchallenge;
					this.mykey = this.challenge.pk1;
					this.hisKey = this.challenge.pk2;
					this.state = this.challenge.state = COMPLETE;
					return;
				}
				if (this.state === UNINITIALISED && tempchallenge.state === COMPLETE) {
					console.log("COMPLETE case?!!");
					return;
				}
				if (tempchallenge.protocol !== this.challenge.protocol || tempchallenge.service !== this.challenge.service) {
					this.state = ERROR;
					throw new Error(`The challenge was expecting protocol '${this.challenge.protocol}' and service '${this.challenge.service}', received '${tempchallenge.protocol}' and '${tempchallenge.service}'`);
				}
				if (this.state === INIT && tempchallenge.state === STEP1) {
					if (!tempchallenge.nonce?.subarray(0, 16).equals(this.challenge.nonce.subarray(0, 16))) {
						this.state = ERROR;
						throw new Error("Nonce has been tampered with");
					}
					if (tempchallenge.timestamp !== this.challenge?.timestamp) {
						this.state = ERROR;
						throw new Error("Timestamp has been tampered with");
					}
					if (!this.mykey?.equals(tempchallenge.pk1)) {
						this.state = ERROR;
						throw new Error(`The challenge has been tampered with. Received pk1 = '${tempchallenge.pk1}', expected pk1 = '${this.mykey}'`);
					}
					const serialized = serializeUnsigned(tempchallenge);
					if (!serialized) {
						this.state = ERROR;
						throw new Error("Error processing Challenge");
					}
					tempchallenge.sign1 = this.version === 0 ? await this.vaultysId.signChallenge_v0(serialized, this.mykey) : await this.vaultysId.signChallenge(serialized);
					this.challenge = tempchallenge;
					this.hisKey = tempchallenge.pk2;
					this.state = this.challenge.state = COMPLETE;
				} else if (this.state === STEP1 && tempchallenge.state === COMPLETE) {
					if (tempchallenge.protocol !== this.challenge.protocol || tempchallenge.service !== this.challenge.service) {
						this.state = ERROR;
						throw new Error(`The challenge was expecting protocol '${this.challenge.protocol}' and service '${this.challenge.service}', received '${tempchallenge.protocol}' and '${tempchallenge.service}'`);
					}
					if (!tempchallenge.nonce?.subarray(16, 32).equals(this.challenge.nonce.subarray(16, 32))) {
						this.state = ERROR;
						throw new Error("Nonce has been tampered with");
					}
					if (tempchallenge.timestamp !== this.challenge?.timestamp) {
						this.state = ERROR;
						throw new Error("Timestamp has been tampered with");
					}
					if (!this.mykey.equals(tempchallenge.pk2)) {
						this.state = ERROR;
						throw new Error(`The challenge pk2 has been tampered with`);
					}
					this.challenge = tempchallenge;
					this.state = COMPLETE;
				} else {
					const error = `The challenge is in an expected state. Received state = '${tempchallenge.state}', expected state = '${this.state + 1}'`;
					this.state = ERROR;
					throw new Error(error);
				}
			}
		}
	};
	Challenger.deserializeCertificate = deserialize;
	Challenger.serializeCertificate_v0 = encode_v0_full;
	Challenger.serializeCertificate = serializeUnsigned;
	exports.default = Challenger;
}));
var require_IdManager = /* @__PURE__ */ __commonJSMin(((exports, module, this$1) => {
	var __importDefault = this$1 && this$1.__importDefault || function(mod) {
		return mod && mod.__esModule ? mod : { "default": mod };
	};
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.instanciateApp = exports.instanciateContact = void 0;
	const Challenger_1 = __importDefault(require_Challenger());
	const KeyManager_1 = require_KeyManager();
	const MemoryChannel_1 = require_MemoryChannel();
	const MemoryStorage_1 = require_MemoryStorage();
	const SoftCredentials_1 = __importDefault(require_SoftCredentials());
	const VaultysId_1 = __importDefault(require_VaultysId());
	const crypto_1 = require_crypto();
	const msgpack_1 = require_dist_cjs();
	const buffer_1 = require_buffer();
	const tweetnacl_1 = __importDefault(require_nacl_fast());
	const platform_1 = require_platform();
	const DeprecatedKeyManager_1 = __importDefault(require_DeprecatedKeyManager());
	const __1 = require_node();
	const ENCRYPTION_HEADER = buffer_1.Buffer.from("7661756c7479732f656e6372797074696f6e2f01", "hex");
	const PRF_NONCE_LENGTH = 32;
	const getSignatureType = (challenge) => {
		if (challenge.startsWith("vaultys://connect?")) return "LOGIN";
		else if (challenge.startsWith("vaultys://signfile?")) return "DOCUMENT";
		else return "UNKNOWN";
	};
	const instanciateContact = (c) => {
		let vaultysId;
		if (c.type === 3) vaultysId = new VaultysId_1.default(KeyManager_1.Fido2Manager.instantiate(c.keyManager), c.certificate, c.type);
		else if (c.type === 4) vaultysId = new VaultysId_1.default(KeyManager_1.Fido2PRFManager.instantiate(c.keyManager), c.certificate, c.type);
		else if (c.keyManager.signer.publicKey.length === 2592) vaultysId = new VaultysId_1.default(KeyManager_1.DilithiumManager.instantiate(c.keyManager), c.certificate, c.type);
		else if (c.keyManager.signer.publicKey.length === 2624) vaultysId = new VaultysId_1.default(KeyManager_1.HybridManager.instantiate(c.keyManager), c.certificate, c.type);
		else if (c.keyManager.proof) vaultysId = new VaultysId_1.default(DeprecatedKeyManager_1.default.instantiate(c.keyManager), c.certificate, c.type);
		else vaultysId = new VaultysId_1.default(KeyManager_1.Ed25519Manager.instantiate(c.keyManager), c.certificate, c.type);
		return vaultysId;
	};
	exports.instanciateContact = instanciateContact;
	const instanciateApp = (a) => {
		return VaultysId_1.default.fromId(buffer_1.Buffer.from(a.serverId, "base64"), a.certificate);
	};
	exports.instanciateApp = instanciateApp;
	exports.default = class IdManager {
		constructor(vaultysId, store) {
			this.protocol_version = 0;
			this.acceptEncryptFile = this.acceptDecryptFile;
			this.vaultysId = vaultysId;
			this.store = store;
			if (!this.store.get("metadata")) this.store.set("metadata", {});
			if (this.vaultysId.keyManager.entropy) this.store.set("entropy", this.vaultysId.keyManager.entropy);
			else this.store.set("secret", this.vaultysId.getSecret());
			this.store.save();
		}
		setProtocolVersion(version) {
			this.protocol_version = version;
		}
		/**
		* Exports the current profile as a backup
		* @param encrypted Whether to encrypt the backup
		* @param passphrase Optional passphrase for encryption (generated if not provided)
		* @returns Object containing backup data and optional passphrase
		*/
		async exportBackup(passphrase) {
			if (!passphrase) {
				const exportedData = {
					version: 1,
					data: buffer_1.Buffer.from((0, msgpack_1.encode)(this.store.toJSON()))
				};
				return (0, msgpack_1.encode)(exportedData);
			} else {
				const backup = await platform_1.platformCrypto.pbkdf2.encrypt(passphrase, buffer_1.Buffer.from((0, msgpack_1.encode)(this.store.toJSON())));
				if (!backup) throw new Error("Failed to encrypt backup");
				return (0, msgpack_1.encode)(backup);
			}
		}
		/**
		* Imports a backup file
		* @param backupData The backup file data as Uint8Array
		* @param passphrase Optional passphrase for decryption (only needed for encrypted backups)
		* @returns Promise resolving to import result or null if import failed
		*/
		static async importBackup(backupData, passphrase) {
			try {
				const backup = (0, msgpack_1.decode)(backupData);
				let importedData;
				if (backup.encryptInfo) {
					if (!passphrase) throw new Error("Passphrase required for encrypted backup");
					if (!backup.data) throw new Error("Invalid backup format");
					importedData = await platform_1.platformCrypto.pbkdf2.decrypt(backup, passphrase);
					if (!importedData) throw new Error("Failed to decrypt backup. Incorrect passphrase?");
				} else importedData = backup.data;
				const store = (0, MemoryStorage_1.storagify)((0, msgpack_1.decode)(importedData), () => {}, () => {});
				return await IdManager.fromStore(store);
			} catch (error) {
				console.error("Import error:", error);
				return null;
			}
		}
		static async fromStore(store) {
			const entropy = store.get("entropy");
			const secret = store.get("secret");
			if (secret) {
				if (entropy) {
					const type = buffer_1.Buffer.from(secret, "base64")[0];
					const vaultysId = await VaultysId_1.default.fromEntropy(entropy, type);
					return new IdManager(vaultysId, store);
				} else {
					const vaultysId = VaultysId_1.default.fromSecret(secret);
					return new IdManager(vaultysId, store);
				}
			} else if (entropy) {
				const vaultysId = await VaultysId_1.default.machineFromEntropy(entropy);
				return new IdManager(vaultysId, store);
			} else {
				const vaultysId = await VaultysId_1.default.generateMachine();
				return new IdManager(vaultysId, store);
			}
		}
		merge(otherStore, master = true) {
			const master_store = master ? otherStore : this.store;
			const slave_store = master ? this.store : otherStore;
			this.store.set("metadata", {
				...slave_store.get("metadata"),
				...master_store.get("metadata")
			});
			["signatures", "wot"].forEach((table) => {
				const other = otherStore.substore(table);
				const me = this.store.substore(table);
				other.list().forEach((k) => {
					if (!me.get(k)) me.set(k, other.get(k));
				});
			});
			const other = otherStore.substore("contacts");
			const me = this.store.substore("contacts");
			const m = master ? other : me;
			const s = master ? me : other;
			other.list().forEach((did) => {
				if (!me.get(did)) me.set(did, other.get(did));
				else {
					const contact = me.get(did);
					contact.metadata = {
						...s.get(did).metadata,
						...m.get(did).metadata
					};
					me.set(did, contact);
				}
			});
			this.store.save();
		}
		async verifyWebOfTrust() {
			let verified = true;
			for (const certid of this.store.substore("wot").list()) {
				const cert = this.store.substore("wot").get(certid);
				verified = verified && await Challenger_1.default.verifyCertificate(buffer_1.Buffer.from(cert));
			}
			for (const appid of this.store.substore("registrations").list()) {
				const app = this.store.substore("registrations").get(appid);
				verified = verified && appid === VaultysId_1.default.fromId(app.serverId, void 0, "base64").did;
			}
			for (const contact of this.contacts) verified = verified && await Challenger_1.default.verifyCertificate(buffer_1.Buffer.from(contact.certificate));
			for (const app of this.apps) verified = verified && await Challenger_1.default.verifyCertificate(buffer_1.Buffer.from(app.certificate));
			return verified;
		}
		isHardware() {
			return this.vaultysId.isHardware();
		}
		async signIn() {
			if (!this.vaultysId.isHardware()) return true;
			await window.CredentialUserInteractionRequest();
			const challenge = (0, crypto_1.randomBytes)(PRF_NONCE_LENGTH);
			const keyManager = this.vaultysId.keyManager;
			const creds = await navigator.credentials.get({ publicKey: {
				challenge,
				allowCredentials: [{
					type: "public-key",
					id: keyManager.fid,
					transports: keyManager.transports
				}],
				userVerification: "discouraged"
			} });
			if (creds == null) return false;
			const response = creds.response;
			const extractedChallenge = SoftCredentials_1.default.extractChallenge(response.clientDataJSON);
			if (challenge.toString("base64") !== extractedChallenge) return false;
			return keyManager.verifyCredentials(creds);
		}
		get contacts() {
			const s = this.store.substore("contacts");
			return s.list().map((did) => s.get(did)).map(exports.instanciateContact).map((contact) => contact.toVersion(this.vaultysId.version));
		}
		get apps() {
			const s = this.store.substore("registrations");
			return s.list().map((did) => s.get(did)).map(exports.instanciateApp).map((app) => app.toVersion(this.vaultysId.version));
		}
		getContact(did) {
			const c = this.store.substore("contacts").get(did);
			if (!c) return null;
			return (0, exports.instanciateContact)(c).toVersion(this.vaultysId.version);
		}
		getApp(did) {
			const app = this.store.substore("registrations").get(did);
			if (!app) return null;
			return (0, exports.instanciateApp)(app).toVersion(this.vaultysId.version);
		}
		setContactMetadata(did, name, value) {
			const c = this.store.substore("contacts").get(did);
			if (c) {
				if (!c.metadata) c.metadata = {};
				c.metadata[name] = value;
			}
		}
		getContactMetadata(did, name) {
			const c = this.store.substore("contacts").get(did);
			if (c && c.metadata) return c.metadata[name];
			return null;
		}
		getContactMetadatas(did) {
			const c = this.store.substore("contacts").get(did);
			if (c && c.metadata) return c.metadata;
			return null;
		}
		async verifyRelationshipCertificate(did) {
			const c = this.store.substore("contacts").get(did) || this.store.substore("registrations").get(did);
			return Challenger_1.default.verifyCertificate(c.certificate);
		}
		set name(n) {
			this.store.get("metadata").name = n;
		}
		get name() {
			return this.store.get("metadata").name;
		}
		get displayName() {
			const metadata = this.store.get("metadata");
			const result = metadata.firstname ? metadata.firstname + " " + (metadata.name ?? "") : metadata.name;
			return result?.length > 0 ? result : "Anonymous " + this.vaultysId.fingerprint?.slice(-4);
		}
		set phone(n) {
			this.store.get("metadata").phone = n;
		}
		get phone() {
			return this.store.get("metadata").phone;
		}
		set email(n) {
			this.store.get("metadata").email = n;
		}
		get email() {
			return this.store.get("metadata").email;
		}
		async signChallenge(challenge) {
			const signature = await this.vaultysId.signChallenge(challenge);
			this.store.substore("signatures").set("" + Date.now(), {
				signature,
				challenge
			});
			this.store.save();
			return signature;
		}
		async signFile(file) {
			const h = (0, crypto_1.hash)("sha256", file.arrayBuffer).toString("hex");
			const challenge = buffer_1.Buffer.from(`vaultys://signfile?hash=${h}&timestamp=${Date.now()}`, "utf-8");
			const payload = {
				challenge,
				signature: await this.vaultysId.signChallenge(challenge)
			};
			this.store.substore("signatures").set(Date.now() + "", payload);
			this.store.save();
			return payload;
		}
		verifyFile(file, fileSignature, contactId, userVerifiation = true) {
			const data = fileSignature.challenge.toString("utf8");
			if (!data.startsWith("vaultys://signfile?")) return false;
			const h = (0, crypto_1.hash)("sha256", file.arrayBuffer).toString("hex");
			const url = new URL(data);
			if (h !== url.searchParams.get("hash")) return false;
			if (url.search.match(/[a-z\d]+=[a-z\d]+/gi)?.length === 2 && url.searchParams.get("timestamp")) return contactId.verifyChallenge(fileSignature.challenge, fileSignature.signature, userVerifiation);
			return false;
		}
		async decryptFile(toDecrypt, channel) {
			const data = new Uint8Array(toDecrypt.arrayBuffer);
			const header = data.slice(0, ENCRYPTION_HEADER.length);
			if (buffer_1.Buffer.from(header).toString("hex") !== ENCRYPTION_HEADER.toString("hex")) throw new Error("Invalid header for encrypted file");
			const prfNonceBytes = data.slice(ENCRYPTION_HEADER.length, ENCRYPTION_HEADER.length + PRF_NONCE_LENGTH);
			const nonceBytes = data.slice(ENCRYPTION_HEADER.length + PRF_NONCE_LENGTH, ENCRYPTION_HEADER.length + PRF_NONCE_LENGTH + tweetnacl_1.default.secretbox.nonceLength);
			const ciphertext = data.slice(ENCRYPTION_HEADER.length + PRF_NONCE_LENGTH + tweetnacl_1.default.secretbox.nonceLength);
			const prf = channel ? await this.requestPRF(channel, "encryption/" + buffer_1.Buffer.from(prfNonceBytes).toString("hex") + "/encryption") : await this.vaultysId.hmac("prf|encryption/" + buffer_1.Buffer.from(prfNonceBytes).toString("hex") + "/encryption|prf");
			if (prf?.length !== PRF_NONCE_LENGTH) throw new Error("Invalid PRF generated");
			const secretKey = (0, crypto_1.hash)("sha256", prf);
			(0, crypto_1.secureErase)(prf);
			const decrypted = tweetnacl_1.default.secretbox.open(ciphertext, nonceBytes, secretKey);
			(0, crypto_1.secureErase)(secretKey);
			if (!decrypted) throw new Error("Decryption failed");
			return {
				name: toDecrypt.name,
				type: toDecrypt.type,
				arrayBuffer: buffer_1.Buffer.from(decrypted)
			};
		}
		async encryptFile(toEncrypt, channel) {
			const prfNonceBytes = (0, crypto_1.randomBytes)(PRF_NONCE_LENGTH);
			const prf = channel ? await this.requestPRF(channel, "encryption/" + buffer_1.Buffer.from(prfNonceBytes).toString("hex") + "/encryption") : await this.vaultysId.hmac("prf|encryption/" + prfNonceBytes.toString("hex") + "/encryption|prf");
			if (prf?.length !== PRF_NONCE_LENGTH) return null;
			const secretKey = (0, crypto_1.hash)("sha256", prf);
			(0, crypto_1.secureErase)(prf);
			const nonceBytes = tweetnacl_1.default.randomBytes(tweetnacl_1.default.secretbox.nonceLength);
			const ciphertext = tweetnacl_1.default.secretbox(new Uint8Array(toEncrypt.arrayBuffer), nonceBytes, secretKey);
			(0, crypto_1.secureErase)(secretKey);
			const result = new Uint8Array(ENCRYPTION_HEADER.length + PRF_NONCE_LENGTH + nonceBytes.length + ciphertext.length);
			result.set(ENCRYPTION_HEADER);
			result.set(prfNonceBytes, ENCRYPTION_HEADER.length);
			result.set(nonceBytes, ENCRYPTION_HEADER.length + PRF_NONCE_LENGTH);
			result.set(ciphertext, ENCRYPTION_HEADER.length + PRF_NONCE_LENGTH + nonceBytes.length);
			return {
				name: toEncrypt.name,
				type: toEncrypt.type,
				arrayBuffer: buffer_1.Buffer.from(result)
			};
		}
		getSignatures() {
			const store = this.store.substore("signatures");
			return store.list().sort().map((date) => {
				const payload = store.get(date);
				const challenge = buffer_1.Buffer.from(payload.challenge).toString("utf-8");
				return {
					date,
					payload,
					challenge,
					type: getSignatureType(challenge)
				};
			});
		}
		migrate(version) {
			this.vaultysId.toVersion(version);
			const s = this.store.substore("contacts");
			for (const did of s.list()) {
				const data = s.get(did);
				const contact = (0, exports.instanciateContact)(data);
				const newContact = contact.toVersion(version);
				if (newContact.did !== did) {
					s.set(newContact.did, {
						...contact,
						...newContact,
						metadata: data.metadata,
						oldDid: did
					});
					s.delete(did);
				}
			}
			const apps = this.store.substore("registrations");
			for (const did of apps.list()) {
				const data = apps.get(did);
				const site = (0, exports.instanciateApp)(data);
				if (site) {
					const newSite = site.toVersion(version);
					if (newSite.did !== did) {
						const name = data.site === did ? newSite.did : data.site;
						apps.set(newSite.did, {
							site: name,
							oldDid: did,
							serverId: newSite.id.toString("base64"),
							certificate: data.certificate,
							timestamp: data.timestamp
						});
						apps.delete(did);
					}
				}
			}
			this.store.save();
		}
		async verifyChallenge(challenge, signature) {
			return this.vaultysId.verifyChallenge(challenge, signature, true);
		}
		async upload(channel, stream) {
			if ((await this.startSRP(channel, "p2p", "transfer")).isComplete()) {
				const { upload } = (0, MemoryChannel_1.StreamChannel)(channel);
				await upload(stream);
			} else channel.send(buffer_1.Buffer.from([0]));
		}
		async download(channel, stream) {
			if ((await this.acceptSRP(channel, "p2p", "transfer")).isComplete()) {
				const { download } = (0, MemoryChannel_1.StreamChannel)(channel);
				await download(stream);
			} else channel.send(buffer_1.Buffer.from([0]));
		}
		async requestConnect(channel, contactdid) {
			let contact = this.getContact(contactdid);
			if (!contact) contact = this.getApp(contactdid);
			if (!contact) throw new Error(contactdid + " is not in the Web of Trust");
			const rand = __1.crypto.randomBytes(16);
			const dh = await this.vaultysId.performDiffieHellman(contact);
			if (!dh) throw new Error("Unable to perform DH");
			channel.send(rand);
			const result2 = await channel.receive();
			const result1 = (0, crypto_1.hash)("sha256", tweetnacl_1.default.scalarMult(rand, dh));
			if (result1.toString("base64") === result2.toString("base64")) return result1;
			else throw new Error("Opening session failed with contact " + contactdid);
		}
		async acceptConnect(channel, contactdid) {
			let contact = this.getContact(contactdid);
			if (!contact) contact = this.getApp(contactdid);
			if (!contact) throw new Error(contactdid + " is not in the Web of Trust");
			const dh = await this.vaultysId.performDiffieHellman(contact);
			if (!dh) throw new Error("Unable to perform DH");
			const rand = await channel.receive();
			const rand2 = buffer_1.Buffer.concat([rand.slice(0, 16), __1.crypto.randomBytes(16)]);
			(0, crypto_1.hash)("sha256", tweetnacl_1.default.scalarMult(rand2, dh));
		}
		async requestDecrypt(channel, toDecrypt) {
			const challenger = await this.acceptSRP(channel, "p2p", "decrypt");
			if (challenger.isComplete()) {
				channel.send(toDecrypt);
				const new_encrypted = await channel.receive();
				return await this.vaultysId.dhiesDecrypt(new_encrypted, challenger.getContactId().id);
			} else channel.send(buffer_1.Buffer.from([0]));
		}
		async acceptDecrypt(channel, accept) {
			const challenger = await this.startSRP(channel, "p2p", "decrypt", {}, accept);
			if (challenger.isComplete()) {
				const toDecrypt = await channel.receive();
				const decrypted = await this.vaultysId.decrypt(toDecrypt.toString("utf-8"));
				if (decrypted) {
					const encrypted = await this.vaultysId.dhiesEncrypt(decrypted, challenger.getContactId().id);
					channel.send(encrypted ?? buffer_1.Buffer.from([0]));
				} else channel.send(buffer_1.Buffer.from([0]));
			} else channel.send(buffer_1.Buffer.from([0]));
		}
		async requestDecryptFile(channel, toDecrypt) {
			return this.decryptFile(toDecrypt, channel);
		}
		async requestEncryptFile(channel, toEncrypt) {
			return this.encryptFile(toEncrypt, channel);
		}
		async acceptDecryptFile(channel, accept) {
			let result_contact = null;
			await this.acceptPRF(channel, (contact, appid) => {
				if (appid.length > 63 && appid.startsWith("encryption/") && appid.endsWith("/encryption")) {
					result_contact = contact;
					return accept?.(contact) || Promise.resolve(true);
				} else return Promise.resolve(false);
			});
			return result_contact;
		}
		async requestSignFile(channel, file) {
			const challenger = await this.acceptSRP(channel, "p2p", "signfile");
			if (challenger.isComplete()) {
				channel.send(buffer_1.Buffer.from((0, msgpack_1.encode)(file)));
				const result = await channel.receive();
				const fileSignature = (0, msgpack_1.decode)(result);
				if (this.verifyFile(file, fileSignature, challenger.getContactId().toVersion(1))) return fileSignature;
				else return void 0;
			} else channel.send(buffer_1.Buffer.from([0]));
		}
		async acceptSignFile(channel, accept) {
			const challenger = await this.startSRP(channel, "p2p", "signfile");
			if (challenger.isComplete()) {
				const result = await channel.receive();
				const file = (0, msgpack_1.decode)(result);
				if (!accept || await accept(challenger.getContactId(), file)) {
					const result = await this.signFile(file);
					channel.send(buffer_1.Buffer.from((0, msgpack_1.encode)(result)));
				} else channel.send(buffer_1.Buffer.from([0]));
			} else channel.send(buffer_1.Buffer.from([0]));
		}
		async requestPRF(channel, appid, accept) {
			if (appid.length < 3) throw new Error("appid is too short, less than 3 characters");
			if (appid.split("|").length > 1) throw new Error("appid contains illegal character |");
			if ((await this.acceptSRP(channel, "p2p", "prf", void 0, accept)).isComplete()) {
				channel.send(buffer_1.Buffer.from(appid, "utf-8"));
				const prf = await channel.receive();
				return buffer_1.Buffer.from(prf);
			} else channel.send(buffer_1.Buffer.from([0]));
		}
		async acceptPRF(channel, accept) {
			const challenger = await this.startSRP(channel, "p2p", "prf");
			if (challenger.isComplete()) {
				const appid = (await channel.receive()).toString("utf-8");
				if (appid.length < 3 || appid.split("|").length > 1) channel.send(buffer_1.Buffer.from([0]));
				else if (!accept || await accept(challenger.getContactId(), appid)) {
					const hmac = await this.vaultysId.hmac("prf|" + appid + "|prf") ?? buffer_1.Buffer.from([0]);
					channel.send(hmac);
					(0, crypto_1.secureErase)(hmac);
				} else channel.send(buffer_1.Buffer.from([0]));
			} else channel.send(buffer_1.Buffer.from([0]));
		}
		listCertificates() {
			const wot = this.store.substore("wot");
			return wot.list().map((timestamp) => {
				const c = wot.get(timestamp);
				if (c.timestamp) return c;
				else {
					const result = {
						...Challenger_1.default.deserializeCertificate(wot.get(timestamp)),
						raw: c
					};
					wot.set(timestamp, result);
					return result;
				}
			});
		}
		async startSRP(channel, protocol, service, metadata = {}, accept) {
			const challenger = new Challenger_1.default(this.vaultysId);
			challenger.createChallenge(protocol, service, this.protocol_version, metadata);
			const cert = challenger.getCertificate();
			if (!cert) {
				channel.close();
				channel.send(buffer_1.Buffer.from([0]));
				throw new Error("Error processing challenge");
			}
			channel.send(cert);
			try {
				const message = await channel.receive();
				const contact = Challenger_1.default.deserializeCertificate(message).pk2;
				if (!contact) {
					channel.send(buffer_1.Buffer.from([0]));
					throw new Error("Contact pk2 is not sent");
				}
				if (accept && !await accept(VaultysId_1.default.fromId(contact))) {
					channel.send(buffer_1.Buffer.from([0]));
					throw new Error("Contact refused");
				}
				await challenger.update(message);
			} catch (error) {
				channel.send(buffer_1.Buffer.from([0]));
				throw new Error(error);
			}
			if (challenger.isComplete()) {
				const certificate = challenger.getCertificate();
				if (!certificate) {
					channel.close();
					channel.send(buffer_1.Buffer.from([0]));
					throw new Error("Error processing challenge");
				}
				channel.send(certificate);
				this.store.substore("wot").set(Date.now() + "", certificate);
				return challenger;
			} else {
				channel.send(buffer_1.Buffer.from([0]));
				throw new Error("Can't add a new contact if the protocol is not complete");
			}
		}
		async acceptSRP(channel, protocol, service, metadata = {}, accept) {
			const challenger = new Challenger_1.default(this.vaultysId);
			try {
				const message = await channel.receive();
				const chal = Challenger_1.default.deserializeCertificate(message);
				if (!chal.pk1) {
					channel.send(buffer_1.Buffer.from([0]));
					throw new Error("Contact pk1 is not sent");
				}
				if (chal.protocol !== protocol) {
					channel.send(buffer_1.Buffer.from([0]));
					throw new Error("protocol is not the one expected: " + chal.protocol + " !=" + protocol);
				}
				if (chal.service !== service) {
					channel.send(buffer_1.Buffer.from([0]));
					throw new Error("service is not the one expected: " + chal.service + " !=" + service);
				}
				if (accept && !await accept(VaultysId_1.default.fromId(chal.pk1))) {
					channel.send(buffer_1.Buffer.from([0]));
					throw new Error("Contact refused");
				}
				await challenger.update(message, metadata);
			} catch (error) {
				channel.send(buffer_1.Buffer.from([0]));
				throw new Error(error);
			}
			const cert = challenger.getCertificate();
			if (!cert) {
				channel.send(buffer_1.Buffer.from([0]));
				await channel.close();
				throw new Error("Error processing challenge");
			}
			channel.send(cert);
			try {
				const message = await channel.receive();
				await challenger.update(message);
			} catch (error) {
				await channel.close();
				throw new Error(error);
			}
			if (challenger.isComplete()) {
				const certificate = challenger.getCertificate();
				this.store.substore("wot").set(Date.now() + "", certificate);
				return challenger;
			} else {
				await channel.close();
				throw new Error("Can't add a new contact if the protocol is not complete");
			}
		}
		saveApp(app, name) {
			app.toVersion(this.vaultysId.version);
			if (!app.isMachine()) this.saveContact(app);
			else {
				const appstore = this.store.substore("registrations");
				if (!appstore.get(app.did)) appstore.set(app.did, {
					site: name ?? app.did,
					serverId: app.id.toString("base64"),
					certificate: app.certificate
				});
			}
		}
		saveContact(contact) {
			contact.toVersion(this.vaultysId.version);
			if (contact.isMachine()) this.saveApp(contact);
			else {
				const contactstore = this.store.substore("contacts");
				if (!contactstore.get(contact.did)) {
					contactstore.set(contact.did, contact);
					this.store.save();
				}
			}
		}
		async askContact(channel, metadata = {}, accept) {
			const contact = (await this.startSRP(channel, "p2p", "auth", metadata, accept)).getContactId();
			this.saveContact(contact);
			return contact;
		}
		async acceptContact(channel, metadata = {}, accept) {
			const contact = (await this.acceptSRP(channel, "p2p", "auth", metadata, accept)).getContactId();
			this.saveContact(contact);
			return contact;
		}
	};
}));
var require_GameOfLifeIcon = /* @__PURE__ */ __commonJSMin(((exports) => {
	Object.defineProperty(exports, "__esModule", { value: true });
	const crypto_1 = require_crypto();
	const squareSize = 10;
	const boardTopx = 0;
	const boardTopy = 0;
	const createFrom256 = (hex) => hex.match(/.{1,4}/g)?.map((line) => parseInt(line, 16).toString(2).padStart(16, "0")) || [];
	const createFromFingerprint = (fp) => createFrom256((0, crypto_1.hash)("sha256", (0, crypto_1.fromHex)(fp.replaceAll(" ", ""))).toString("hex"));
	const nextstep = (bin, memo) => {
		const output = [];
		for (let i = 0; i < 16; i++) {
			let line = "";
			for (let j = 0; j < 16; j++) {
				let count = 0;
				for (let k = i - 1; k < i + 2; k++) for (let l = j - 1; l < j + 2; l++) if (k > -1 && k < 16 && l > -1 && l < 16) {
					if ((k != i || l != j) && bin[k][l] == "1") count++;
				}
				let live = false;
				if (count == 3) live = true;
				else if (count == 2 && bin[i][j] == "1") live = true;
				line += live ? "1" : "O";
				if (memo && live) memo[i][j]++;
			}
			output.push(line);
		}
		return output;
	};
	const heatMapColorforValue = (value, offset = 1) => {
		return "hsl(" + ((1 - value) * 240 + offset) + ", 100%, 50%)";
	};
	const renderMemo = (data, mapcolors = 2, context) => {
		let min = 1e3;
		let max = 0;
		const memo = JSON.parse(JSON.stringify(data));
		for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
			memo[i][j] = memo[15 - i][j] = memo[i][15 - j] = memo[15 - i][15 - j] = memo[i][j] + memo[15 - i][j] + memo[i][15 - j] + memo[15 - i][15 - j];
			const val = memo[i][j];
			if (val < min) min = val;
			if (val > max) max = val;
		}
		for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) {
			context.fillStyle = heatMapColorforValue(Math.floor((memo[i][j] - min) * mapcolors / max) / mapcolors, max * max);
			let xOffset = boardTopx + j * squareSize;
			let yOffset = boardTopy + i * squareSize;
			context.fillRect(xOffset, yOffset, squareSize, squareSize);
		}
	};
	exports.default = {
		renderFingerprint: (fp, canvas, steps = 32) => {
			let step = createFromFingerprint(fp.replaceAll(" ", ""));
			let memo = step?.map((line) => line.split("").map((c) => parseInt(c)));
			const context = canvas.getContext("2d");
			if (!context || !memo) return;
			for (let t = 0; t < steps; t++) step = nextstep(step, memo);
			renderMemo(memo, 3, context);
			return canvas;
		},
		animateFingerprint: async (fp, canvas, steps = 32, speed = 500) => {
			let step = createFromFingerprint(fp.replaceAll(" ", ""));
			let memo = step?.map((line) => line.split("").map((c) => parseInt(c)));
			const context = canvas.getContext("2d");
			if (!context || !memo) return;
			for (let t = 0; t < steps; t++) {
				step = nextstep(step, memo);
				renderMemo(memo, 3, context);
				await new Promise((resolve) => setTimeout(resolve, speed));
			}
			renderMemo(memo, 3, context);
			return canvas;
		}
	};
}));
export { require_IdManager as n, require_Challenger as r, require_GameOfLifeIcon as t };
