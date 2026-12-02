import { a as __toCommonJS, i as __require, t as __commonJSMin } from "./rolldown-runtime-TCK6c26A.mjs";
import { t as require_dist_cjs } from "./vendor-m9dAjZ7B.mjs";
import { o as require_nacl_fast } from "./vendor-CONma5yo.mjs";
import { t as require_buffer } from "./vendor-CgVuYP4d.mjs";
import { a as require_SoftCredentials, i as require_webauthn, o as require_pqCrypto, r as require_cryptoChannel, s as require_crypto } from "./vendor-CgZ8UFid.mjs";
import { t as require_dist } from "./vendor-hVAYCixB.mjs";
import { n as init_ed25519, t as ed25519_exports } from "./vendor-B0p2D2dt.mjs";
import { l as require_cbor } from "./vendor-Br1eYwJf.mjs";
import { t as require_dist$1 } from "./vendor-Bvb8iDWy.mjs";
var require_AbstractKeyManager = /* @__PURE__ */ __commonJSMin(((exports) => {
	Object.defineProperty(exports, "__esModule", { value: true });
	var KeyManager = class {
		constructor() {}
		static createFromEntropy(entropy, swapIndex) {
			throw new Error("Method must be implemented by concrete class");
		}
		static generate() {
			throw new Error("Method must be implemented by concrete class");
		}
		static fromSecret(secret) {
			throw new Error("Method must be implemented by concrete class");
		}
		static instantiate(obj) {
			throw new Error("Method must be implemented by concrete class");
		}
		static fromId(id) {
			throw new Error("Method must be implemented by concrete class");
		}
		async sign(data) {
			if (this.capability == "public") return null;
			return (await this.getSigner()).sign(data);
		}
		/**
		* Static method to perform a Diffie-Hellman key exchange between two KeyManager instances
		* @param keyManager1 First KeyManager instance
		* @param keyManager2 Second KeyManager instance
		* @returns A shared secret that both parties can derive
		*/
		static async diffieHellman(keyManager1, keyManager2) {
			return await keyManager1.performDiffieHellman(keyManager2);
		}
		static encrypt(plaintext, recipientIds) {
			throw new Error("Method must be implemented by concrete class");
		}
	};
	exports.default = KeyManager;
}));
var require_CypherManager = /* @__PURE__ */ __commonJSMin(((exports, module, this$10) => {
	var __importDefault = this$10 && this$10.__importDefault || function(mod) {
		return mod && mod.__esModule ? mod : { "default": mod };
	};
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.DHIES = void 0;
	exports.getCypherPublicKeyFromId = getCypherPublicKeyFromId;
	const saltpack_1 = require_dist();
	const crypto_1 = require_crypto();
	const buffer_1 = require_buffer();
	const tweetnacl_1 = __importDefault(require_nacl_fast());
	const AbstractKeyManager_1 = __importDefault(require_AbstractKeyManager());
	const msgpack_1 = require_dist_cjs();
	const sha256 = (data) => (0, crypto_1.hash)("sha256", data);
	/**
	* DHIES (Diffie-Hellman Integrated Encryption Scheme) for KeyManager
	* Provides authenticated encryption using Diffie-Hellman key exchange
	*/
	var DHIES = class {
		constructor(keyManager) {
			this.keyManager = keyManager;
		}
		/**
		* Encrypts a message for a recipient using DHIES
		*
		* @param message The plaintext message to encrypt
		* @param recipientPublicKey The recipient's public key
		* @returns Encrypted message with ephemeral public key and authentication tag, or null if encryption fails
		*/
		async encrypt(message, recipientPublicKey) {
			if (this.keyManager.capability === "public") {
				console.error("Cannot encrypt with DHIES using a public KeyManager");
				return null;
			}
			await this.keyManager.getCypher();
			const messageBuffer = typeof message === "string" ? buffer_1.Buffer.from(message, "utf8") : message;
			try {
				const ephemeralKeypair = tweetnacl_1.default.box.keyPair();
				const sharedSecret = buffer_1.Buffer.from(tweetnacl_1.default.scalarMult(ephemeralKeypair.secretKey, recipientPublicKey));
				const kdfOutput = this.kdf(sharedSecret, this.keyManager.cypher.publicKey, recipientPublicKey);
				const encryptionKey = kdfOutput.encryptionKey;
				const macKey = kdfOutput.macKey;
				const nonce = (0, crypto_1.randomBytes)(24);
				const ciphertext = buffer_1.Buffer.from(tweetnacl_1.default.secretbox(messageBuffer, nonce, encryptionKey));
				const dataToAuthenticate = buffer_1.Buffer.concat([
					this.keyManager.cypher.publicKey,
					nonce,
					ciphertext
				]);
				const mac = this.computeMAC(macKey, dataToAuthenticate);
				const encryptedMessage = buffer_1.Buffer.concat([
					nonce,
					ephemeralKeypair.publicKey,
					ciphertext,
					mac
				]);
				(0, crypto_1.secureErase)(sharedSecret);
				(0, crypto_1.secureErase)(ephemeralKeypair.secretKey);
				(0, crypto_1.secureErase)(encryptionKey);
				(0, crypto_1.secureErase)(macKey);
				return encryptedMessage;
			} catch (error) {
				console.error("DHIES encryption failed:", error);
				return null;
			}
		}
		/**
		* Decrypts a message encrypted with DHIES
		*
		* @param encryptedMessage The complete encrypted message from the encrypt method
		* @returns Decrypted message as a Buffer, or null if decryption fails
		*/
		async decrypt(encryptedMessage, senderPublicKey) {
			if (this.keyManager.capability === "public") {
				console.error("Cannot decrypt with DHIES using a public KeyManager");
				return null;
			}
			try {
				const nonce = encryptedMessage.slice(0, 24);
				const ephemeralPublicKey = encryptedMessage.slice(24, 56);
				const mac = encryptedMessage.slice(encryptedMessage.length - 32);
				const ciphertext = encryptedMessage.slice(56, encryptedMessage.length - 32);
				await this.keyManager.getCypher();
				const sharedSecret = buffer_1.Buffer.from(tweetnacl_1.default.scalarMult(this.keyManager.cypher.secretKey, ephemeralPublicKey));
				const kdfOutput = this.kdf(sharedSecret, senderPublicKey, this.keyManager.cypher.publicKey);
				const encryptionKey = kdfOutput.encryptionKey;
				const macKey = kdfOutput.macKey;
				const dataToAuthenticate = buffer_1.Buffer.concat([
					senderPublicKey,
					nonce,
					ciphertext
				]);
				const computedMac = this.computeMAC(macKey, dataToAuthenticate);
				if (!this.constantTimeEqual(mac, computedMac)) {
					console.error("DHIES: MAC verification failed");
					return null;
				}
				const plaintext = tweetnacl_1.default.secretbox.open(ciphertext, nonce, encryptionKey);
				if (!plaintext) {
					console.error("DHIES: Decryption failed");
					return null;
				}
				const result = buffer_1.Buffer.from(plaintext);
				(0, crypto_1.secureErase)(sharedSecret);
				(0, crypto_1.secureErase)(encryptionKey);
				(0, crypto_1.secureErase)(macKey);
				return result;
			} catch (error) {
				console.error("DHIES decryption failed:", error);
				return null;
			}
		}
		/**
		* Key Derivation Function: Derives encryption and MAC keys from the shared secret
		*/
		kdf(sharedSecret, ephemeralPublicKey, staticPublicKey) {
			const context = buffer_1.Buffer.concat([
				buffer_1.Buffer.from("DHIES-KDF"),
				ephemeralPublicKey,
				staticPublicKey
			]);
			const encryptionKeyMaterial = (0, crypto_1.hash)("sha512", buffer_1.Buffer.concat([
				sharedSecret,
				context,
				buffer_1.Buffer.from([1])
			]));
			const macKeyMaterial = (0, crypto_1.hash)("sha512", buffer_1.Buffer.concat([
				sharedSecret,
				context,
				buffer_1.Buffer.from([2])
			]));
			return {
				encryptionKey: encryptionKeyMaterial.slice(0, 32),
				macKey: macKeyMaterial.slice(0, 32)
			};
		}
		/**
		* Computes MAC for authenticated encryption
		*/
		computeMAC(macKey, data) {
			return (0, crypto_1.hash)("sha256", buffer_1.Buffer.concat([macKey, data]));
		}
		/**
		* Constant-time comparison of two buffers to prevent timing attacks
		*/
		constantTimeEqual(a, b) {
			if (a.length !== b.length) return false;
			let result = 0;
			for (let i = 0; i < a.length; i++) result |= a[i] ^ b[i];
			return result === 0;
		}
	};
	exports.DHIES = DHIES;
	function getCypherPublicKeyFromId(id) {
		return (0, msgpack_1.decode)(id).e;
	}
	var CypherManager = class extends AbstractKeyManager_1.default {
		constructor() {
			super();
			this.version = 1;
			this.capability = "private";
			this.authType = "";
			this.encType = "X25519KeyAgreementKey2019";
		}
		async getCypher() {
			const cypher = this.cypher;
			return {
				hmac: (message) => cypher.secretKey ? (0, crypto_1.hmac)("sha256", buffer_1.Buffer.from(cypher.secretKey), "VaultysID/" + message + "/end") : void 0,
				signcrypt: async (plaintext, publicKeys) => (0, saltpack_1.encryptAndArmor)(plaintext, cypher, publicKeys),
				decrypt: async (encryptedMessage, senderKey) => (0, saltpack_1.dearmorAndDecrypt)(encryptedMessage, cypher, senderKey),
				diffieHellman: async (publicKey) => buffer_1.Buffer.from(tweetnacl_1.default.scalarMult(cypher.secretKey, publicKey))
			};
		}
		cleanSecureData() {
			if (this.cypher?.secretKey) {
				(0, crypto_1.secureErase)(this.cypher.secretKey);
				delete this.cypher.secretKey;
			}
			if (this.entropy) {
				(0, crypto_1.secureErase)(this.entropy);
				delete this.entropy;
			}
		}
		/**
		* Performs a Diffie-Hellman key exchange with another KeyManager instance
		* @param otherKeyManager The other party's KeyManager instance
		* @returns A shared secret that can be used for symmetric encryption
		*/
		async performDiffieHellman(otherKeyManager) {
			if (this.capability === "public") {
				console.error("Cannot perform DH key exchange with a public key capability");
				return null;
			}
			const cypher = await this.getCypher();
			const otherKey = otherKeyManager.cypher.publicKey;
			const sharedSecret = await cypher.diffieHellman(otherKey);
			const derivedKey = sha256(sharedSecret);
			(0, crypto_1.secureErase)(sharedSecret);
			return derivedKey;
		}
		/**
		* Static method to perform a Diffie-Hellman key exchange between two KeyManager instances
		* @param keyManager1 First KeyManager instance
		* @param keyManager2 Second KeyManager instance
		* @returns A shared secret that both parties can derive
		*/
		static async diffieHellman(keyManager1, keyManager2) {
			return keyManager1.performDiffieHellman(keyManager2);
		}
		/**
		* Encrypt a message using DHIES for a recipient
		* @param message Message to encrypt
		* @param recipientId Recipient's KeyManager ID
		* @returns Encrypted message or null if encryption fails
		*/
		async dhiesEncrypt(message, recipientId) {
			return new DHIES(this).encrypt(message, getCypherPublicKeyFromId(recipientId));
		}
		/**
		* Decrypt a message encrypted with DHIES
		* @param encryptedMessage Encrypted message from dhiesEncrypt
		* @returns Decrypted message or null if decryption fails
		*/
		async dhiesDecrypt(encryptedMessage, senderId) {
			return new DHIES(this).decrypt(encryptedMessage, getCypherPublicKeyFromId(senderId));
		}
		static async encrypt(plaintext, recipientIds) {
			const publicKeys = recipientIds.map(getCypherPublicKeyFromId);
			return await (0, saltpack_1.encryptAndArmor)(plaintext, null, publicKeys);
		}
		async signcrypt(plaintext, recipientIds) {
			const publicKeys = recipientIds.map(getCypherPublicKeyFromId);
			return await (await this.getCypher()).signcrypt(plaintext, publicKeys);
		}
		async decrypt(encryptedMessage, senderId = null) {
			const cypher = await this.getCypher();
			const senderKey = senderId ? getCypherPublicKeyFromId(senderId) : null;
			return (await cypher.decrypt(encryptedMessage, senderKey)).toString();
		}
		getSecretHash(data) {
			const toHash = buffer_1.Buffer.concat([
				data,
				buffer_1.Buffer.from("secrethash"),
				this.cypher.secretKey
			]);
			return (0, crypto_1.hash)("sha256", toHash);
		}
	};
	exports.default = CypherManager;
}));
var require_DilithiumManager = /* @__PURE__ */ __commonJSMin(((exports, module, this$9) => {
	var __importDefault = this$9 && this$9.__importDefault || function(mod) {
		return mod && mod.__esModule ? mod : { "default": mod };
	};
	Object.defineProperty(exports, "__esModule", { value: true });
	const crypto_1 = require_crypto();
	const buffer_1 = require_buffer();
	const tweetnacl_1 = __importDefault(require_nacl_fast());
	const msgpack_1 = require_dist_cjs();
	const pqCrypto_1 = require_pqCrypto();
	const CypherManager_1 = __importDefault(require_CypherManager());
	const sha512 = (data) => (0, crypto_1.hash)("sha512", data);
	exports.default = class DilithiumManager extends CypherManager_1.default {
		constructor() {
			super();
			this.authType = "DilithiumVerificationKey2025";
		}
		static async createFromEntropy(entropy) {
			const km = new DilithiumManager();
			km.entropy = entropy;
			km.capability = "private";
			km.seed = sha512(entropy);
			km.signer = (0, pqCrypto_1.generateDilithiumKeyPair)(km.seed.slice(0, 32));
			const cypher = tweetnacl_1.default.box.keyPair.fromSecretKey(km.seed.slice(32, 64));
			km.cypher = {
				publicKey: buffer_1.Buffer.from(cypher.publicKey),
				secretKey: buffer_1.Buffer.from(cypher.secretKey)
			};
			return km;
		}
		static generate() {
			return DilithiumManager.createFromEntropy((0, crypto_1.randomBytes)(32));
		}
		getSecret() {
			return buffer_1.Buffer.from((0, msgpack_1.encode)({
				v: this.version,
				s: this.seed
			}));
		}
		get id() {
			return buffer_1.Buffer.from((0, msgpack_1.encode)({
				v: this.version,
				x: this.signer.publicKey,
				e: this.cypher.publicKey
			}));
		}
		static fromSecret(secret) {
			const data = (0, msgpack_1.decode)(secret);
			const km = new DilithiumManager();
			km.version = data.v ?? 0;
			km.capability = "private";
			km.seed = buffer_1.Buffer.from(data.s);
			km.signer = (0, pqCrypto_1.generateDilithiumKeyPair)(km.seed.slice(0, 32));
			const seed2 = km.seed.slice(32, 64);
			const cypher = tweetnacl_1.default.box.keyPair.fromSecretKey(seed2);
			km.cypher = {
				publicKey: buffer_1.Buffer.from(cypher.publicKey),
				secretKey: buffer_1.Buffer.from(cypher.secretKey)
			};
			return km;
		}
		static instantiate(obj) {
			const km = new DilithiumManager();
			km.version = obj.version ?? 0;
			km.signer = { publicKey: obj.signer.publicKey.data ? buffer_1.Buffer.from(obj.signer.publicKey.data) : buffer_1.Buffer.from(obj.signer.publicKey) };
			km.cypher = { publicKey: obj.cypher.publicKey.data ? buffer_1.Buffer.from(obj.cypher.publicKey.data) : buffer_1.Buffer.from(obj.cypher.publicKey) };
			return km;
		}
		static fromId(id) {
			const data = (0, msgpack_1.decode)(id);
			const km = new DilithiumManager();
			km.version = data.v ?? 0;
			km.capability = "public";
			km.signer = { publicKey: data.x };
			km.cypher = { publicKey: data.e };
			return km;
		}
		getSigner() {
			this.signer.secretKey;
			const sign = (data) => Promise.resolve((0, pqCrypto_1.signDilithium)(data, this.signer.secretKey));
			return Promise.resolve({ sign });
		}
		verify(data, signature, userVerificationIgnored) {
			return (0, pqCrypto_1.verifyDilithium)(data, signature, this.signer.publicKey);
		}
	};
}));
var require_HybridManager = /* @__PURE__ */ __commonJSMin(((exports, module, this$8) => {
	var __importDefault = this$8 && this$8.__importDefault || function(mod) {
		return mod && mod.__esModule ? mod : { "default": mod };
	};
	Object.defineProperty(exports, "__esModule", { value: true });
	const crypto_1 = require_crypto();
	const buffer_1 = require_buffer();
	const tweetnacl_1 = __importDefault(require_nacl_fast());
	const msgpack_1 = require_dist_cjs();
	const pqCrypto_1 = require_pqCrypto();
	const CypherManager_1 = __importDefault(require_CypherManager());
	const ed25519_js_1 = (init_ed25519(), __toCommonJS(ed25519_exports));
	const sha512 = (data) => (0, crypto_1.hash)("sha512", data);
	exports.default = class HybridManager extends CypherManager_1.default {
		constructor() {
			super();
			this.authType = "DilithiumEdDSAVerificationKey2025";
		}
		static async createFromEntropy(entropy) {
			const km = new HybridManager();
			km.entropy = entropy;
			km.capability = "private";
			km.seed = sha512(entropy);
			const signerSeed = sha512(km.seed.slice(0, 32));
			km.pqSigner = (0, pqCrypto_1.generateDilithiumKeyPair)(signerSeed.slice(0, 32));
			km.edSigner = {
				publicKey: buffer_1.Buffer.from(ed25519_js_1.ed25519.getPublicKey(signerSeed.slice(32, 64))),
				secretKey: signerSeed.slice(32, 64)
			};
			km.signer = {
				publicKey: buffer_1.Buffer.concat([km.edSigner.publicKey, km.pqSigner.publicKey]),
				secretKey: buffer_1.Buffer.concat([km.edSigner.secretKey, km.pqSigner.secretKey])
			};
			const cypher = tweetnacl_1.default.box.keyPair.fromSecretKey(km.seed.slice(32, 64));
			km.cypher = {
				publicKey: buffer_1.Buffer.from(cypher.publicKey),
				secretKey: buffer_1.Buffer.from(cypher.secretKey)
			};
			return km;
		}
		static generate() {
			return HybridManager.createFromEntropy((0, crypto_1.randomBytes)(32));
		}
		getSecret() {
			return buffer_1.Buffer.from((0, msgpack_1.encode)({
				v: this.version,
				alg: "hybrid",
				s: this.seed
			}));
		}
		get id() {
			return buffer_1.Buffer.from((0, msgpack_1.encode)({
				v: this.version,
				x: this.signer.publicKey,
				e: this.cypher.publicKey
			}));
		}
		static fromSecret(secret) {
			const data = (0, msgpack_1.decode)(secret);
			if (data.alg !== "hybrid") throw new Error("Not a secret for Hybrid Cryptography");
			const km = new HybridManager();
			km.version = data.v ?? 0;
			km.capability = "private";
			km.seed = buffer_1.Buffer.from(data.s);
			const signerSeed = sha512(km.seed.slice(0, 32));
			km.pqSigner = (0, pqCrypto_1.generateDilithiumKeyPair)(signerSeed.slice(0, 32));
			km.edSigner = {
				publicKey: buffer_1.Buffer.from(ed25519_js_1.ed25519.getPublicKey(signerSeed.slice(32, 64))),
				secretKey: signerSeed.slice(32, 64)
			};
			km.signer = {
				publicKey: buffer_1.Buffer.concat([km.edSigner.publicKey, km.pqSigner.publicKey]),
				secretKey: buffer_1.Buffer.concat([km.edSigner.secretKey, km.pqSigner.secretKey])
			};
			const cypher = tweetnacl_1.default.box.keyPair.fromSecretKey(km.seed.slice(32, 64));
			km.cypher = {
				publicKey: buffer_1.Buffer.from(cypher.publicKey),
				secretKey: buffer_1.Buffer.from(cypher.secretKey)
			};
			return km;
		}
		static instantiate(obj) {
			const km = new HybridManager();
			km.version = obj.version ?? 0;
			km.signer = { publicKey: obj.signer.publicKey.data ? buffer_1.Buffer.from(obj.signer.publicKey.data) : buffer_1.Buffer.from(obj.signer.publicKey) };
			km.edSigner = { publicKey: km.signer.publicKey.slice(0, 32) };
			km.pqSigner = { publicKey: km.signer.publicKey.slice(32) };
			km.cypher = { publicKey: obj.cypher.publicKey.data ? buffer_1.Buffer.from(obj.cypher.publicKey.data) : buffer_1.Buffer.from(obj.cypher.publicKey) };
			return km;
		}
		static fromId(id) {
			const data = (0, msgpack_1.decode)(id);
			const km = new HybridManager();
			km.version = data.v ?? 0;
			km.capability = "public";
			km.signer = { publicKey: data.x };
			km.edSigner = { publicKey: data.x.slice(0, 32) };
			km.pqSigner = { publicKey: data.x.slice(32) };
			km.cypher = { publicKey: data.e };
			return km;
		}
		getSigner() {
			const sign = (data) => {
				const sign1 = ed25519_js_1.ed25519.sign(data, this.edSigner.secretKey);
				const sign2 = (0, pqCrypto_1.signDilithium)(buffer_1.Buffer.concat([data, sign1]), this.pqSigner.secretKey);
				return Promise.resolve(buffer_1.Buffer.concat([sign1, sign2]));
			};
			return Promise.resolve({ sign });
		}
		verify(data, signature, userVerificationIgnored) {
			const sign1 = signature.slice(0, 64);
			const sign2 = signature.slice(64);
			if (!ed25519_js_1.ed25519.verify(sign1, data, this.edSigner.publicKey)) return false;
			return (0, pqCrypto_1.verifyDilithium)(buffer_1.Buffer.concat([data, sign1]), sign2, this.pqSigner.publicKey);
		}
	};
}));
var require_Fido2Manager = /* @__PURE__ */ __commonJSMin(((exports, module, this$7) => {
	var __importDefault = this$7 && this$7.__importDefault || function(mod) {
		return mod && mod.__esModule ? mod : { "default": mod };
	};
	Object.defineProperty(exports, "__esModule", { value: true });
	const crypto_1 = require_crypto();
	const cbor_1 = __importDefault(require_cbor());
	const tweetnacl_1 = __importDefault(require_nacl_fast());
	const webauthn_1 = require_webauthn();
	const msgpack_1 = require_dist_cjs();
	const SoftCredentials_1 = __importDefault(require_SoftCredentials());
	const buffer_1 = require_buffer();
	const pqCrypto_1 = require_pqCrypto();
	const CypherManager_1 = __importDefault(require_CypherManager());
	const sha512 = (data) => (0, crypto_1.hash)("sha512", data);
	const sha256 = (data) => (0, crypto_1.hash)("sha256", data);
	const lookup = {
		usb: 1,
		nfc: 2,
		ble: 4,
		internal: 8,
		hybrid: 16,
		"smart-card": 32
	};
	const getTransports = (num) => Object.keys(lookup).filter((i) => num && lookup[i]);
	const fromTransports = (transports) => transports.reduceRight((memo, i) => memo + (lookup[i] ? lookup[i] : 0), 0);
	const getAuthTypeFromCkey = (ckey) => {
		const type = cbor_1.default.decode(ckey).get(1);
		if (type === 1) return "Ed25519VerificationKey2020";
		else if (type === 2) return "P256VerificationKey2020";
		else return "Unknown";
	};
	const getSignerFromCkey = (ckey) => {
		const k = cbor_1.default.decode(ckey);
		let publicKey = buffer_1.Buffer.from([]);
		if (k.get(3) == -7) publicKey = buffer_1.Buffer.concat([
			buffer_1.Buffer.from("04", "hex"),
			k.get(-2),
			k.get(-3)
		]);
		else if (k.get(3) == -8) publicKey = k.get(-2);
		else if (k.get(3) == pqCrypto_1.PQ_COSE_ALG.DILITHIUM2) publicKey = k.get(-101);
		return { publicKey };
	};
	const serializeID_v0 = (km) => {
		const version = buffer_1.Buffer.from([
			131,
			161,
			118,
			0
		]);
		const ckey = buffer_1.Buffer.concat([buffer_1.Buffer.from([
			161,
			99,
			197,
			0,
			km.ckey.length
		]), km.ckey]);
		const cypher = buffer_1.Buffer.concat([buffer_1.Buffer.from([
			161,
			101,
			197,
			0,
			km.cypher.publicKey.length
		]), km.cypher.publicKey]);
		return buffer_1.Buffer.concat([
			version,
			ckey,
			cypher
		]);
	};
	exports.default = class Fido2Manager extends CypherManager_1.default {
		constructor() {
			super();
			this._transports = 0;
			this.encType = "X25519KeyAgreementKey2019";
			this.webAuthn = (0, webauthn_1.getWebAuthnProvider)();
		}
		get transports() {
			return getTransports(this._transports);
		}
		static async createFromAttestation(attestation) {
			const f2m = new Fido2Manager();
			f2m.ckey = SoftCredentials_1.default.getCOSEPublicKey(attestation);
			f2m.authType = getAuthTypeFromCkey(f2m.ckey);
			f2m.fid = buffer_1.Buffer.from(attestation.id, "base64");
			const response = attestation.response;
			const transports = response.getTransports ? response.getTransports() : ["usb"];
			f2m._transports = fromTransports(transports);
			f2m.signer = getSignerFromCkey(f2m.ckey);
			const entropy = (0, crypto_1.randomBytes)(32);
			const seed = sha512(entropy);
			const cypher = tweetnacl_1.default.box.keyPair.fromSecretKey(seed.slice(0, 32));
			f2m.cypher = {
				publicKey: buffer_1.Buffer.from(cypher.publicKey),
				secretKey: buffer_1.Buffer.from(cypher.secretKey)
			};
			f2m.entropy = entropy;
			return f2m;
		}
		get id() {
			if (this.version === 0) return serializeID_v0(this);
			else return buffer_1.Buffer.from((0, msgpack_1.encode)({
				v: this.version,
				c: this.ckey,
				e: this.cypher.publicKey
			}));
		}
		getSecret() {
			return buffer_1.Buffer.from((0, msgpack_1.encode)({
				v: this.version,
				f: this.fid,
				t: this._transports,
				c: this.ckey,
				e: this.cypher.secretKey
			}));
		}
		static fromSecret(secret) {
			const data = (0, msgpack_1.decode)(secret);
			const f2m = new Fido2Manager();
			f2m.version = data.v ?? 0;
			f2m.capability = "private";
			f2m.fid = typeof data.f === "string" ? buffer_1.Buffer.from(data.f, "base64") : data.f;
			f2m._transports = data.t ? data.t : 15;
			f2m.ckey = data.c;
			f2m.authType = getAuthTypeFromCkey(f2m.ckey);
			f2m.signer = getSignerFromCkey(data.c);
			const cypher = tweetnacl_1.default.box.keyPair.fromSecretKey(data.e);
			f2m.cypher = {
				publicKey: buffer_1.Buffer.from(cypher.publicKey),
				secretKey: buffer_1.Buffer.from(cypher.secretKey)
			};
			return f2m;
		}
		static instantiate(obj) {
			const f2m = new this();
			f2m.version = obj.version ?? 0;
			f2m.fid = typeof obj.fid === "string" ? buffer_1.Buffer.from(obj.fid, "base64") : obj.fid;
			f2m._transports = obj.t ? obj.t : 15;
			f2m.ckey = obj.ckey.data ? buffer_1.Buffer.from(obj.ckey.data) : buffer_1.Buffer.from(obj.ckey);
			f2m.signer = getSignerFromCkey(f2m.ckey);
			f2m.authType = getAuthTypeFromCkey(f2m.ckey);
			f2m.cypher = { publicKey: obj.cypher.publicKey.data ? buffer_1.Buffer.from(obj.cypher.publicKey.data) : buffer_1.Buffer.from(obj.cypher.publicKey) };
			return f2m;
		}
		static fromId(id) {
			const data = (0, msgpack_1.decode)(id);
			const f2m = new this();
			f2m.version = data.v ?? 0;
			f2m.capability = "public";
			f2m.fid = typeof data.f === "string" ? buffer_1.Buffer.from(data.f, "base64") : data.f;
			f2m.ckey = data.c;
			f2m.signer = getSignerFromCkey(data.c);
			f2m.authType = getAuthTypeFromCkey(f2m.ckey);
			f2m.cypher = { publicKey: data.e };
			return f2m;
		}
		async getSigner() {
			return { sign: async (data) => {
				if (!navigator.credentials) return null;
				try {
					await window?.CredentialUserInteractionRequest();
				} catch (error) {}
				const publicKey = {
					challenge: (0, crypto_1.hash)("sha256", data),
					userVerification: "preferred",
					allowCredentials: [{
						type: "public-key",
						id: this.fid,
						transports: getTransports(this._transports)
					}]
				};
				const { response } = await this.webAuthn.get(publicKey);
				const publicKeyResponse = response;
				const output = {
					s: buffer_1.Buffer.from(publicKeyResponse.signature),
					c: buffer_1.Buffer.from(publicKeyResponse.clientDataJSON),
					a: buffer_1.Buffer.from(publicKeyResponse.authenticatorData)
				};
				return buffer_1.Buffer.from((0, msgpack_1.encode)(output));
			} };
		}
		verify(data, signature, userVerification = false) {
			const signatureBuffer = buffer_1.Buffer.from(signature);
			const decoded = (0, msgpack_1.decode)(signatureBuffer);
			const response = {
				signature: decoded.s,
				clientDataJSON: decoded.c,
				authenticatorData: decoded.a,
				userHandle: buffer_1.Buffer.from([]).buffer
			};
			if ((0, crypto_1.hash)("sha256", data).toString("base64") !== SoftCredentials_1.default.extractChallenge(response.clientDataJSON)) return false;
			return SoftCredentials_1.default.simpleVerify(this.ckey, response, userVerification);
		}
		verifyCredentials(credentials, userVerification = false) {
			if (credentials.id !== this.fid.toString("base64")) return false;
			const response = credentials.response;
			if (buffer_1.Buffer.from(response.authenticatorData.slice(0, 32)).toString("hex") !== sha256(buffer_1.Buffer.from(credentials.id, "base64")).toString("hex")) return false;
			return SoftCredentials_1.default.simpleVerify(this.ckey, response, userVerification);
		}
		async createRevocationCertificate() {
			return null;
		}
	};
}));
var require_Fido2PRFManager = /* @__PURE__ */ __commonJSMin(((exports, module, this$6) => {
	var __importDefault = this$6 && this$6.__importDefault || function(mod) {
		return mod && mod.__esModule ? mod : { "default": mod };
	};
	Object.defineProperty(exports, "__esModule", { value: true });
	const crypto_1 = require_crypto();
	const cbor_1 = __importDefault(require_cbor());
	const tweetnacl_1 = __importDefault(require_nacl_fast());
	const SoftCredentials_1 = __importDefault(require_SoftCredentials());
	const msgpack_1 = require_dist_cjs();
	const Fido2Manager_1 = __importDefault(require_Fido2Manager());
	const buffer_1 = require_buffer();
	const pqCrypto_1 = require_pqCrypto();
	const lookup = {
		usb: 1,
		nfc: 2,
		ble: 4,
		internal: 8,
		hybrid: 16,
		"smart-card": 32
	};
	const getTransports = (num) => Object.keys(lookup).filter((i) => num && lookup[i]);
	const fromTransports = (transports) => transports.reduceRight((memo, i) => memo + (lookup[i] ? lookup[i] : 0), 0);
	const getAuthTypeFromCkey = (ckey) => {
		const type = cbor_1.default.decode(ckey, { extendedResults: true }).value.get(1);
		if (type === 1) return "Ed25519VerificationKey2020";
		else if (type === 2) return "P256VerificationKey2020";
		else return "Unknown";
	};
	const getSignerFromCkey = (ckey) => {
		const k = cbor_1.default.decode(ckey, { extendedResults: true }).value;
		let publicKey = buffer_1.Buffer.from([]);
		if (k.get(3) == -7) publicKey = buffer_1.Buffer.concat([
			buffer_1.Buffer.from("04", "hex"),
			k.get(-2),
			k.get(-3)
		]);
		else if (k.get(3) == -8) publicKey = k.get(-2);
		else if (k.get(3) == pqCrypto_1.PQ_COSE_ALG.DILITHIUM5) publicKey = k.get(pqCrypto_1.PQ_COSE_KEY_PARAMS.DILITHIUM_PK);
		return { publicKey };
	};
	exports.default = class Fido2PRFManager extends Fido2Manager_1.default {
		constructor() {
			super();
			this.prfsalt = buffer_1.Buffer.from("VaultysID salt");
		}
		static async createFromAttestation(attestation) {
			const f2m = new Fido2PRFManager();
			f2m.ckey = SoftCredentials_1.default.getCOSEPublicKey(attestation);
			f2m.authType = getAuthTypeFromCkey(f2m.ckey);
			f2m.fid = buffer_1.Buffer.from(attestation.id, "base64");
			const response = attestation.response;
			const transports = response.getTransports ? response.getTransports() : ["usb"];
			f2m._transports = fromTransports(transports);
			f2m.signer = getSignerFromCkey(f2m.ckey);
			await f2m.getCypher();
			delete f2m.cypher.secretKey;
			return f2m;
		}
		get id() {
			return buffer_1.Buffer.from((0, msgpack_1.encode)({
				v: this.version,
				c: this.ckey,
				e: this.cypher.publicKey
			}));
		}
		getSecret() {
			return buffer_1.Buffer.from((0, msgpack_1.encode)({
				v: this.version,
				f: this.fid,
				t: this._transports,
				c: this.ckey,
				e: this.cypher.publicKey
			}));
		}
		static fromSecret(secret) {
			const data = (0, msgpack_1.decode)(secret);
			const f2m = new Fido2PRFManager();
			f2m.version = data.v ?? 0;
			f2m.capability = "private";
			f2m.fid = typeof data.f === "string" ? buffer_1.Buffer.from(data.f, "base64") : data.f;
			f2m._transports = data.t ? data.t : 15;
			f2m.ckey = data.c;
			f2m.authType = getAuthTypeFromCkey(f2m.ckey);
			f2m.signer = getSignerFromCkey(data.c);
			f2m.cypher = { publicKey: data.e };
			return f2m;
		}
		cleanSecureData() {
			if (this.cypher?.secretKey) {
				(0, crypto_1.secureErase)(this.cypher.secretKey);
				delete this.cypher.secretKey;
			}
		}
		async getCypher() {
			if (!this.cypher?.secretKey) {
				const publicKey = {
					challenge: buffer_1.Buffer.from([]),
					userVerification: "preferred",
					allowCredentials: [{
						type: "public-key",
						id: this.fid,
						transports: getTransports(this._transports)
					}],
					extensions: { prf: { eval: { first: this.prfsalt } } }
				};
				const { prf } = (await this.webAuthn.get(publicKey)).getClientExtensionResults();
				const first = prf?.results?.first;
				if (!first) throw new Error("PRF failed");
				const cypher = tweetnacl_1.default.box.keyPair.fromSecretKey(new Uint8Array(first));
				this.cypher = {
					publicKey: buffer_1.Buffer.from(cypher.publicKey),
					secretKey: buffer_1.Buffer.from(cypher.secretKey)
				};
			}
			return super.getCypher();
		}
		async createRevocationCertificate() {
			return null;
		}
	};
}));
var require_Ed25519Manager = /* @__PURE__ */ __commonJSMin(((exports, module, this$5) => {
	var __importDefault = this$5 && this$5.__importDefault || function(mod) {
		return mod && mod.__esModule ? mod : { "default": mod };
	};
	Object.defineProperty(exports, "__esModule", { value: true });
	const saltpack_1 = require_dist();
	const crypto_1 = require_crypto();
	const buffer_1 = require_buffer();
	const tweetnacl_1 = __importDefault(require_nacl_fast());
	const msgpack_1 = require_dist_cjs();
	const ed25519_js_1 = (init_ed25519(), __toCommonJS(ed25519_exports));
	const CypherManager_1 = __importDefault(require_CypherManager());
	const sha512 = (data) => (0, crypto_1.hash)("sha512", data);
	exports.default = class Ed25519Manager extends CypherManager_1.default {
		constructor() {
			super();
			this.version = 1;
			this.capability = "private";
			this.authType = "Ed25519VerificationKey2020";
		}
		static async createFromEntropy(entropy) {
			const km = new Ed25519Manager();
			km.entropy = entropy;
			km.capability = "private";
			const seed = sha512(entropy);
			km.signer = {
				publicKey: buffer_1.Buffer.from(ed25519_js_1.ed25519.getPublicKey(seed.slice(0, 32))),
				secretKey: seed.slice(0, 32)
			};
			const cypher = tweetnacl_1.default.box.keyPair.fromSecretKey(seed.slice(32, 64));
			km.cypher = {
				publicKey: buffer_1.Buffer.from(cypher.publicKey),
				secretKey: buffer_1.Buffer.from(cypher.secretKey)
			};
			return km;
		}
		static generate() {
			return Ed25519Manager.createFromEntropy((0, crypto_1.randomBytes)(32));
		}
		get id() {
			return buffer_1.Buffer.from((0, msgpack_1.encode)({
				v: this.version,
				x: this.signer.publicKey,
				e: this.cypher.publicKey
			}));
		}
		async getCypher() {
			const cypher = this.cypher;
			return {
				hmac: (message) => cypher.secretKey ? (0, crypto_1.hmac)("sha256", buffer_1.Buffer.from(cypher.secretKey), "VaultysID/" + message + "/end") : void 0,
				signcrypt: async (plaintext, publicKeys) => (0, saltpack_1.encryptAndArmor)(plaintext, cypher, publicKeys),
				decrypt: async (encryptedMessage, senderKey) => (0, saltpack_1.dearmorAndDecrypt)(encryptedMessage, cypher, senderKey),
				diffieHellman: async (publicKey) => buffer_1.Buffer.from(tweetnacl_1.default.scalarMult(cypher.secretKey, publicKey))
			};
		}
		getSigner() {
			const secretKey = this.signer.secretKey;
			const sign = (data) => Promise.resolve(buffer_1.Buffer.from(ed25519_js_1.ed25519.sign(data, secretKey)));
			return Promise.resolve({ sign });
		}
		getSecret() {
			return buffer_1.Buffer.from((0, msgpack_1.encode)({
				v: this.version,
				x: this.signer.secretKey,
				e: this.cypher.secretKey
			}));
		}
		static fromSecret(secret) {
			const data = (0, msgpack_1.decode)(secret);
			const km = new Ed25519Manager();
			km.version = data.v ?? 0;
			km.capability = "private";
			km.signer = {
				secretKey: data.x.slice(0, 32),
				publicKey: buffer_1.Buffer.from(ed25519_js_1.ed25519.getPublicKey(data.x.slice(0, 32)))
			};
			const cypher = tweetnacl_1.default.box.keyPair.fromSecretKey(data.e);
			km.cypher = {
				publicKey: buffer_1.Buffer.from(cypher.publicKey),
				secretKey: buffer_1.Buffer.from(cypher.secretKey)
			};
			return km;
		}
		static instantiate(obj) {
			const km = new Ed25519Manager();
			km.version = obj.version ?? 0;
			km.signer = { publicKey: obj.signer.publicKey.data ? buffer_1.Buffer.from(obj.signer.publicKey.data) : buffer_1.Buffer.from(obj.signer.publicKey) };
			km.cypher = { publicKey: obj.cypher.publicKey.data ? buffer_1.Buffer.from(obj.cypher.publicKey.data) : buffer_1.Buffer.from(obj.cypher.publicKey) };
			return km;
		}
		static fromId(id) {
			const data = (0, msgpack_1.decode)(id);
			const km = new Ed25519Manager();
			km.version = data.v ?? 0;
			km.capability = "public";
			km.signer = { publicKey: data.x };
			km.cypher = { publicKey: data.e };
			return km;
		}
		verify(data, signature, userVerificationIgnored) {
			return ed25519_js_1.ed25519.verify(signature, data, this.signer.publicKey);
		}
		cleanSecureData() {
			if (this.cypher?.secretKey) {
				(0, crypto_1.secureErase)(this.cypher.secretKey);
				delete this.cypher.secretKey;
			}
			if (this.signer?.secretKey) {
				(0, crypto_1.secureErase)(this.signer.secretKey);
				delete this.signer.secretKey;
			}
			if (this.entropy) {
				(0, crypto_1.secureErase)(this.entropy);
				delete this.entropy;
			}
		}
	};
}));
var require_DeprecatedKeyManager = /* @__PURE__ */ __commonJSMin(((exports, module, this$4) => {
	var __createBinding = this$4 && this$4.__createBinding || (Object.create ? (function(o, m, k, k2) {
		if (k2 === void 0) k2 = k;
		var desc = Object.getOwnPropertyDescriptor(m, k);
		if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) desc = {
			enumerable: true,
			get: function() {
				return m[k];
			}
		};
		Object.defineProperty(o, k2, desc);
	}) : (function(o, m, k, k2) {
		if (k2 === void 0) k2 = k;
		o[k2] = m[k];
	}));
	var __setModuleDefault = this$4 && this$4.__setModuleDefault || (Object.create ? (function(o, v) {
		Object.defineProperty(o, "default", {
			enumerable: true,
			value: v
		});
	}) : function(o, v) {
		o["default"] = v;
	});
	var __importStar = this$4 && this$4.__importStar || (function() {
		var ownKeys = function(o) {
			ownKeys = Object.getOwnPropertyNames || function(o) {
				var ar = [];
				for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
				return ar;
			};
			return ownKeys(o);
		};
		return function(mod) {
			if (mod && mod.__esModule) return mod;
			var result = {};
			if (mod != null) {
				for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
			}
			__setModuleDefault(result, mod);
			return result;
		};
	})();
	var __importDefault = this$4 && this$4.__importDefault || function(mod) {
		return mod && mod.__esModule ? mod : { "default": mod };
	};
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.DHIES = exports.privateDerivePath = exports.publicDerivePath = void 0;
	const saltpack_1 = require_dist();
	const crypto_1 = require_crypto();
	const buffer_1 = require_buffer();
	const tweetnacl_1 = __importDefault(require_nacl_fast());
	const msgpack_1 = require_dist_cjs();
	const bip32fix = __importStar(require_dist$1());
	const AbstractKeyManager_1 = __importDefault(require_AbstractKeyManager());
	const bip32 = bip32fix.default ?? bip32fix;
	const LEVEL_ROOT = 1;
	const LEVEL_DERIVED = 2;
	const sha512 = (data) => (0, crypto_1.hash)("sha512", data);
	const sha256 = (data) => (0, crypto_1.hash)("sha256", data);
	const serializeID_v0 = (km) => {
		const version = buffer_1.Buffer.from([
			132,
			161,
			118,
			0
		]);
		const proof = buffer_1.Buffer.from([
			161,
			112,
			197,
			0,
			km.proof?.length,
			...km.proof || []
		]);
		const sign = buffer_1.Buffer.from([
			161,
			120,
			197,
			0,
			km.signer.publicKey.length,
			...km.signer.publicKey
		]);
		const cypher = buffer_1.Buffer.from([
			161,
			101,
			197,
			0,
			km.cypher.publicKey.length,
			...km.cypher.publicKey
		]);
		return buffer_1.Buffer.concat([
			version,
			proof,
			sign,
			cypher
		]);
	};
	const publicDerivePath = (node, path) => {
		let result = node;
		if (path.startsWith("m/")) path = path.slice(2);
		path.split("/").forEach((d) => {
			if (d[d.length - 1] == "'") result = result.derive(2147483648 + parseInt(d.substring(0, d.length - 1)));
			else result = result.derive(parseInt(d));
		});
		return result;
	};
	exports.publicDerivePath = publicDerivePath;
	const privateDerivePath = (node, path) => {
		let result = node;
		if (path.startsWith("m/")) path = path.slice(2);
		path.split("/").forEach((d) => {
			if (d[d.length - 1] == "'") result = result.derive(2147483648 + parseInt(d.substring(0, d.length - 1)));
			else result = result.derive(parseInt(d));
		});
		return result;
	};
	exports.privateDerivePath = privateDerivePath;
	/**
	* DHIES (Diffie-Hellman Integrated Encryption Scheme) for KeyManager
	* Provides authenticated encryption using Diffie-Hellman key exchange
	*/
	var DHIES = class {
		constructor(keyManager) {
			this.keyManager = keyManager;
		}
		/**
		* Encrypts a message for a recipient using DHIES
		*
		* @param message The plaintext message to encrypt
		* @param recipientPublicKey The recipient's public key
		* @returns Encrypted message with ephemeral public key and authentication tag, or null if encryption fails
		*/
		async encrypt(message, recipientPublicKey) {
			if (this.keyManager.capability === "public") {
				console.error("Cannot encrypt with DHIES using a public KeyManager");
				return null;
			}
			const cypher = await this.keyManager.getCypher();
			const messageBuffer = typeof message === "string" ? buffer_1.Buffer.from(message, "utf8") : message;
			try {
				const ephemeralKey = (0, crypto_1.randomBytes)(32);
				const dh = await cypher.diffieHellman(recipientPublicKey);
				const sharedSecret = buffer_1.Buffer.from(tweetnacl_1.default.scalarMult(ephemeralKey, dh));
				const kdfOutput = this.kdf(sharedSecret, this.keyManager.cypher.publicKey, recipientPublicKey);
				const encryptionKey = kdfOutput.encryptionKey;
				const macKey = kdfOutput.macKey;
				const nonce = (0, crypto_1.randomBytes)(24);
				const ciphertext = buffer_1.Buffer.from(tweetnacl_1.default.secretbox(messageBuffer, nonce, encryptionKey));
				const dataToAuthenticate = buffer_1.Buffer.concat([
					this.keyManager.cypher.publicKey,
					nonce,
					ciphertext
				]);
				const mac = this.computeMAC(macKey, dataToAuthenticate);
				const encryptedMessage = buffer_1.Buffer.concat([
					nonce,
					ephemeralKey,
					ciphertext,
					mac
				]);
				(0, crypto_1.secureErase)(sharedSecret);
				(0, crypto_1.secureErase)(dh);
				(0, crypto_1.secureErase)(encryptionKey);
				(0, crypto_1.secureErase)(macKey);
				return encryptedMessage;
			} catch (error) {
				console.error("DHIES encryption failed:", error);
				return null;
			}
		}
		/**
		* Decrypts a message encrypted with DHIES
		*
		* @param encryptedMessage The complete encrypted message from the encrypt method
		* @returns Decrypted message as a Buffer, or null if decryption fails
		*/
		async decrypt(encryptedMessage, senderPublicKey) {
			if (this.keyManager.capability === "public") {
				console.error("Cannot decrypt with DHIES using a public KeyManager");
				return null;
			}
			try {
				const nonce = encryptedMessage.slice(0, 24);
				const ephemeralKey = encryptedMessage.slice(24, 56);
				const mac = encryptedMessage.slice(encryptedMessage.length - 32);
				const ciphertext = encryptedMessage.slice(56, encryptedMessage.length - 32);
				const dh = await (await this.keyManager.getCypher()).diffieHellman(senderPublicKey);
				const sharedSecret = buffer_1.Buffer.from(tweetnacl_1.default.scalarMult(ephemeralKey, dh));
				const kdfOutput = this.kdf(sharedSecret, senderPublicKey, this.keyManager.cypher.publicKey);
				const encryptionKey = kdfOutput.encryptionKey;
				const macKey = kdfOutput.macKey;
				const dataToAuthenticate = buffer_1.Buffer.concat([
					senderPublicKey,
					nonce,
					ciphertext
				]);
				const computedMac = this.computeMAC(macKey, dataToAuthenticate);
				if (!this.constantTimeEqual(mac, computedMac)) {
					console.error("DHIES: MAC verification failed");
					return null;
				}
				const plaintext = tweetnacl_1.default.secretbox.open(ciphertext, nonce, encryptionKey);
				if (!plaintext) {
					console.error("DHIES: Decryption failed");
					return null;
				}
				const result = buffer_1.Buffer.from(plaintext);
				(0, crypto_1.secureErase)(sharedSecret);
				(0, crypto_1.secureErase)(encryptionKey);
				(0, crypto_1.secureErase)(macKey);
				return result;
			} catch (error) {
				console.error("DHIES decryption failed:", error);
				return null;
			}
		}
		/**
		* Key Derivation Function: Derives encryption and MAC keys from the shared secret
		*/
		kdf(sharedSecret, ephemeralPublicKey, staticPublicKey) {
			const context = buffer_1.Buffer.concat([
				buffer_1.Buffer.from("DHIES-KDF"),
				ephemeralPublicKey,
				staticPublicKey
			]);
			const encryptionKeyMaterial = (0, crypto_1.hash)("sha512", buffer_1.Buffer.concat([
				sharedSecret,
				context,
				buffer_1.Buffer.from([1])
			]));
			const macKeyMaterial = (0, crypto_1.hash)("sha512", buffer_1.Buffer.concat([
				sharedSecret,
				context,
				buffer_1.Buffer.from([2])
			]));
			return {
				encryptionKey: encryptionKeyMaterial.slice(0, 32),
				macKey: macKeyMaterial.slice(0, 32)
			};
		}
		/**
		* Computes MAC for authenticated encryption
		*/
		computeMAC(macKey, data) {
			return (0, crypto_1.hash)("sha256", buffer_1.Buffer.concat([macKey, data]));
		}
		/**
		* Constant-time comparison of two buffers to prevent timing attacks
		*/
		constantTimeEqual(a, b) {
			if (a.length !== b.length) return false;
			let result = 0;
			for (let i = 0; i < a.length; i++) result |= a[i] ^ b[i];
			return result === 0;
		}
	};
	exports.DHIES = DHIES;
	exports.default = class DeprecatedKeyManager {
		constructor() {
			this.level = 1;
			this.version = 1;
			this.capability = "private";
			this.authType = "Ed25519VerificationKey2020";
			this.encType = "X25519KeyAgreementKey2019";
		}
		static async create_Id25519_fromEntropy(entropy, swapIndex = 0) {
			const km = new DeprecatedKeyManager();
			km.entropy = entropy;
			km.level = LEVEL_ROOT;
			km.capability = "private";
			const seed = sha512(entropy);
			const derivedKey = (0, exports.privateDerivePath)(await bip32.Bip32PrivateKey.fromEntropy(seed.slice(0, 32)), `m/1'/0'/${swapIndex}'`);
			km.proofKey = {
				publicKey: derivedKey.toBip32PublicKey().toPublicKey().toBytes(),
				secretKey: derivedKey.toBytes()
			};
			km.swapIndex = swapIndex;
			km.proof = (0, crypto_1.hash)("sha256", km.proofKey.publicKey);
			const privateKey = (0, exports.privateDerivePath)(derivedKey, "/0'");
			km.signer = {
				publicKey: privateKey.toBip32PublicKey().toPublicKey().toBytes(),
				secretKey: privateKey.toBytes()
			};
			const swapIndexBuffer = buffer_1.Buffer.alloc(8);
			swapIndexBuffer.writeBigInt64LE(BigInt(swapIndex), 0);
			const seed2 = sha256(buffer_1.Buffer.concat([seed.slice(32, 64), swapIndexBuffer]));
			const cypher = tweetnacl_1.default.box.keyPair.fromSecretKey(seed2);
			km.cypher = {
				publicKey: buffer_1.Buffer.from(cypher.publicKey),
				secretKey: buffer_1.Buffer.from(cypher.secretKey)
			};
			return km;
		}
		static generate_Id25519() {
			return DeprecatedKeyManager.create_Id25519_fromEntropy((0, crypto_1.randomBytes)(32));
		}
		get id() {
			if (this.version == 0) return serializeID_v0(this);
			else return buffer_1.Buffer.from((0, msgpack_1.encode)({
				v: this.version,
				p: this.proof,
				x: this.signer.publicKey,
				e: this.cypher.publicKey
			}));
		}
		async getCypher() {
			const cypher = this.cypher;
			return {
				hmac: (message) => cypher.secretKey ? (0, crypto_1.hmac)("sha256", buffer_1.Buffer.from(buffer_1.Buffer.from(cypher.secretKey).toString("hex"), "utf-8"), "VaultysID/" + message + "/end") : void 0,
				signcrypt: async (plaintext, publicKeys) => (0, saltpack_1.encryptAndArmor)(plaintext, cypher, publicKeys),
				decrypt: async (encryptedMessage, senderKey) => (0, saltpack_1.dearmorAndDecrypt)(encryptedMessage, cypher, senderKey),
				diffieHellman: async (publicKey) => buffer_1.Buffer.from(tweetnacl_1.default.scalarMult(cypher.secretKey, publicKey))
			};
		}
		async getSigner() {
			const secretKey = this.signer.secretKey;
			return new bip32.Bip32PrivateKey(secretKey).toPrivateKey();
		}
		getSecret() {
			return buffer_1.Buffer.from((0, msgpack_1.encode)({
				v: this.version,
				p: this.proof,
				x: this.signer.secretKey,
				e: this.cypher.secretKey
			}));
		}
		static fromSecret(secret) {
			const data = (0, msgpack_1.decode)(secret);
			const km = new DeprecatedKeyManager();
			km.version = data.v ?? 0;
			km.level = LEVEL_DERIVED;
			km.capability = "private";
			km.proof = data.p;
			km.signer = {
				secretKey: data.x,
				publicKey: new bip32.Bip32PrivateKey(data.x).toBip32PublicKey().toPublicKey().toBytes()
			};
			const cypher = tweetnacl_1.default.box.keyPair.fromSecretKey(data.e);
			km.cypher = {
				publicKey: buffer_1.Buffer.from(cypher.publicKey),
				secretKey: buffer_1.Buffer.from(cypher.secretKey)
			};
			return km;
		}
		static instantiate(obj) {
			const km = new DeprecatedKeyManager();
			km.version = obj.version ?? 0;
			km.level = obj.level;
			km.proof = obj.proof.data ? buffer_1.Buffer.from(obj.proof.data) : buffer_1.Buffer.from(obj.proof);
			km.signer = { publicKey: obj.signer.publicKey.data ? buffer_1.Buffer.from(obj.signer.publicKey.data) : buffer_1.Buffer.from(obj.signer.publicKey) };
			km.cypher = { publicKey: obj.cypher.publicKey.data ? buffer_1.Buffer.from(obj.cypher.publicKey.data) : buffer_1.Buffer.from(obj.cypher.publicKey) };
			return km;
		}
		static fromId(id) {
			const data = (0, msgpack_1.decode)(id);
			const km = new DeprecatedKeyManager();
			km.version = data.v ?? 0;
			km.level = LEVEL_DERIVED;
			km.capability = "public";
			km.proof = data.p;
			km.signer = { publicKey: data.x };
			km.cypher = { publicKey: data.e };
			return km;
		}
		async sign(data) {
			if (this.capability == "public") return null;
			return (await this.getSigner()).sign(data);
		}
		verify(data, signature, userVerificationIgnored) {
			try {
				return bip32.Bip32PublicKey.fromBytes(this.signer.publicKey).toPublicKey().verify(signature, data);
			} catch (error) {
				return false;
			}
		}
		async createSwapingCertificate() {
			if (this.level === LEVEL_ROOT && this.entropy) {
				const hiscp = {
					newId: (await DeprecatedKeyManager.create_Id25519_fromEntropy(this.entropy, this.swapIndex + 1)).id,
					proofKey: this.proofKey.publicKey,
					timestamp: Date.now(),
					signature: buffer_1.Buffer.from([])
				};
				const timestampBuffer = buffer_1.Buffer.alloc(8);
				timestampBuffer.writeBigUInt64LE(BigInt(hiscp.timestamp), 0);
				const hiscpBuffer = buffer_1.Buffer.concat([
					hiscp.newId,
					hiscp.proofKey,
					timestampBuffer
				]);
				hiscp.signature = new bip32.Bip32PrivateKey(this.proofKey.secretKey).toPrivateKey().sign(hiscpBuffer);
				return hiscp;
			}
			return null;
		}
		async verifySwapingCertificate(hiscp) {
			if ((0, crypto_1.hash)("sha256", hiscp.proofKey).toString("hex") === this.proof?.toString("hex")) {
				const timestampBuffer = buffer_1.Buffer.alloc(8);
				timestampBuffer.writeBigUInt64LE(BigInt(hiscp.timestamp), 0);
				DeprecatedKeyManager.fromId(hiscp.newId);
				const hiscpBuffer = buffer_1.Buffer.concat([
					hiscp.newId,
					hiscp.proofKey,
					timestampBuffer
				]);
				return bip32.Bip32PublicKey.fromBytes(hiscp.proofKey).toPublicKey().verify(hiscpBuffer, hiscp.signature);
			} else return false;
		}
		cleanSecureData() {
			if (this.cypher?.secretKey) {
				(0, crypto_1.secureErase)(this.cypher.secretKey);
				delete this.cypher.secretKey;
			}
			if (this.signer?.secretKey) {
				(0, crypto_1.secureErase)(this.signer.secretKey);
				delete this.signer.secretKey;
			}
			if (this.entropy) {
				(0, crypto_1.secureErase)(this.entropy);
				delete this.entropy;
			}
		}
		/**
		* Performs a Diffie-Hellman key exchange with another KeyManager instance
		* @param otherKeyManager The other party's KeyManager instance
		* @returns A shared secret that can be used for symmetric encryption
		*/
		async performDiffieHellman(otherKeyManager) {
			if (this.capability === "public") {
				console.error("Cannot perform DH key exchange with a public key capability");
				return null;
			}
			const cypher = await this.getCypher();
			const otherKey = otherKeyManager.cypher.publicKey;
			const sharedSecret = await cypher.diffieHellman(otherKey);
			const derivedKey = sha256(sharedSecret);
			(0, crypto_1.secureErase)(sharedSecret);
			return derivedKey;
		}
		/**
		* Static method to perform a Diffie-Hellman key exchange between two KeyManager instances
		* @param keyManager1 First KeyManager instance
		* @param keyManager2 Second KeyManager instance
		* @returns A shared secret that both parties can derive
		*/
		static async diffieHellman(keyManager1, keyManager2) {
			return keyManager1.performDiffieHellman(keyManager2);
		}
		/**
		* Encrypt a message using DHIES for a recipient
		* @param message Message to encrypt
		* @param recipientId Recipient's KeyManager ID
		* @returns Encrypted message or null if encryption fails
		*/
		async dhiesEncrypt(message, recipientId) {
			const recipientKM = AbstractKeyManager_1.default.fromId(recipientId);
			return new DHIES(this).encrypt(message, recipientKM.cypher.publicKey);
		}
		/**
		* Decrypt a message encrypted with DHIES
		* @param encryptedMessage Encrypted message from dhiesEncrypt
		* @returns Decrypted message or null if decryption fails
		*/
		async dhiesDecrypt(encryptedMessage, senderId) {
			const senderKM = AbstractKeyManager_1.default.fromId(senderId);
			return new DHIES(this).decrypt(encryptedMessage, senderKM.cypher.publicKey);
		}
		static async encrypt(plaintext, recipientIds) {
			const publicKeys = recipientIds.map(AbstractKeyManager_1.default.fromId).map((km) => km.cypher.publicKey);
			return await (0, saltpack_1.encryptAndArmor)(plaintext, null, publicKeys);
		}
		async signcrypt(plaintext, recipientIds) {
			const publicKeys = recipientIds.map(AbstractKeyManager_1.default.fromId).map((km) => km.cypher.publicKey);
			return await (await this.getCypher()).signcrypt(plaintext, publicKeys);
		}
		async decrypt(encryptedMessage, senderId = null) {
			const cypher = await this.getCypher();
			const senderKey = senderId ? AbstractKeyManager_1.default.fromId(senderId).cypher.publicKey : null;
			return (await cypher.decrypt(encryptedMessage, senderKey)).toString();
		}
		getSecretHash(data) {
			const toHash = buffer_1.Buffer.concat([
				data,
				buffer_1.Buffer.from("secrethash"),
				this.cypher.secretKey
			]);
			return (0, crypto_1.hash)("sha256", toHash);
		}
	};
}));
var require_KeyManager = /* @__PURE__ */ __commonJSMin(((exports, module, this$3) => {
	var __importDefault = this$3 && this$3.__importDefault || function(mod) {
		return mod && mod.__esModule ? mod : { "default": mod };
	};
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.DeprecatedKeyManager = exports.Ed25519Manager = exports.Fido2PRFManager = exports.Fido2Manager = exports.DilithiumManager = exports.HybridManager = void 0;
	exports.DilithiumManager = __importDefault(require_DilithiumManager()).default;
	exports.HybridManager = __importDefault(require_HybridManager()).default;
	exports.Fido2Manager = __importDefault(require_Fido2Manager()).default;
	exports.Fido2PRFManager = __importDefault(require_Fido2PRFManager()).default;
	exports.Ed25519Manager = __importDefault(require_Ed25519Manager()).default;
	const AbstractKeyManager_1 = __importDefault(require_AbstractKeyManager());
	exports.DeprecatedKeyManager = __importDefault(require_DeprecatedKeyManager()).default;
	exports.default = AbstractKeyManager_1.default;
}));
var require_VaultysId = /* @__PURE__ */ __commonJSMin(((exports, module, this$2) => {
	var __importDefault = this$2 && this$2.__importDefault || function(mod) {
		return mod && mod.__esModule ? mod : { "default": mod };
	};
	Object.defineProperty(exports, "__esModule", { value: true });
	const crypto_1 = require_crypto();
	const KeyManager_1 = require_KeyManager();
	const SoftCredentials_1 = __importDefault(require_SoftCredentials());
	const webauthn_1 = require_webauthn();
	const buffer_1 = require_buffer();
	const pqCrypto_1 = require_pqCrypto();
	const CypherManager_1 = __importDefault(require_CypherManager());
	const DeprecatedKeyManager_1 = __importDefault(require_DeprecatedKeyManager());
	const TYPE_MACHINE = 0;
	const TYPE_PERSON = 1;
	const TYPE_ORGANIZATION = 2;
	const TYPE_FIDO2 = 3;
	const TYPE_FIDO2PRF = 4;
	const SIGN_INCIPIT = buffer_1.Buffer.from("VAULTYS_SIGN", "utf8");
	var VaultysId = class VaultysId {
		constructor(keyManager, certificate, type = TYPE_MACHINE) {
			this.encrypt = VaultysId.encrypt;
			this.type = type;
			this.keyManager = keyManager;
			this.certificate = certificate;
		}
		static fromId(id, certificate, encoding = "hex") {
			let cleanId = id;
			if (id.data) cleanId = buffer_1.Buffer.from(id.data);
			if (id instanceof Uint8Array) cleanId = buffer_1.Buffer.from(id);
			if (typeof id === "string") cleanId = buffer_1.Buffer.from(id, encoding);
			const type = cleanId[0];
			if (type === TYPE_FIDO2) {
				const f2m = KeyManager_1.Fido2Manager.fromId(cleanId.slice(1));
				return new VaultysId(f2m, certificate, type);
			} else if (type === TYPE_FIDO2PRF) {
				const f2m = KeyManager_1.Fido2PRFManager.fromId(cleanId.slice(1));
				return new VaultysId(f2m, certificate, type);
			} else if (cleanId.length === 2638) {
				const pqm = KeyManager_1.DilithiumManager.fromId(cleanId.slice(1));
				return new VaultysId(pqm, certificate, type);
			} else if (cleanId.length === 2670) {
				const pqm = KeyManager_1.HybridManager.fromId(cleanId.slice(1));
				return new VaultysId(pqm, certificate, type);
			} else if (cleanId.length === 77) {
				const km = KeyManager_1.Ed25519Manager.fromId(cleanId.slice(1));
				return new VaultysId(km, certificate, type);
			} else {
				const km = DeprecatedKeyManager_1.default.fromId(cleanId.slice(1));
				return new VaultysId(km, certificate, type);
			}
		}
		static async fromEntropy(entropy, type, alg = "ed25519") {
			const cleanedEntropy = entropy;
			if (alg === "dilithium") {
				const km = await KeyManager_1.DilithiumManager.createFromEntropy(cleanedEntropy);
				return new VaultysId(km, void 0, type);
			} else if (alg === "dilithium_ed25519") {
				const km = await KeyManager_1.HybridManager.createFromEntropy(cleanedEntropy);
				return new VaultysId(km, void 0, type);
			} else {
				const km = await KeyManager_1.Ed25519Manager.createFromEntropy(cleanedEntropy);
				return new VaultysId(km, void 0, type);
			}
		}
		static async createWebauthn(passkey = true, onPRFEnabled) {
			const options = VaultysId.createPublicKeyCredentialCreationOptions(passkey);
			const attestation = await (0, webauthn_1.getWebAuthnProvider)().create(options);
			if (!attestation) return null;
			else return VaultysId.fido2FromAttestation(attestation, onPRFEnabled);
		}
		static async createPQC() {
			const options = VaultysId.createPublicKeyCredentialOptionsPQC();
			const attestation = await (0, webauthn_1.getWebAuthnProvider)().create(options);
			if (!attestation) return null;
			else return VaultysId.fido2FromAttestation(attestation);
		}
		static async fido2FromAttestation(attestation, onPRFEnabled) {
			SoftCredentials_1.default.verifyPackedAttestation(attestation.response, true);
			if (attestation.getClientExtensionResults().prf?.enabled && (!onPRFEnabled || await onPRFEnabled())) {
				const f2m = await KeyManager_1.Fido2PRFManager.createFromAttestation(attestation);
				return new VaultysId(f2m, void 0, TYPE_FIDO2PRF);
			} else {
				const f2m = await KeyManager_1.Fido2Manager.createFromAttestation(attestation);
				return new VaultysId(f2m, void 0, TYPE_FIDO2);
			}
		}
		static async machineFromEntropy(entropy) {
			return VaultysId.fromEntropy(entropy, TYPE_MACHINE);
		}
		static async organizationFromEntropy(entropy) {
			return VaultysId.fromEntropy(entropy, TYPE_ORGANIZATION);
		}
		static async personFromEntropy(entropy) {
			return VaultysId.fromEntropy(entropy, TYPE_PERSON);
		}
		static fromSecret(secret, encoding = "hex") {
			const secretBuffer = buffer_1.Buffer.from(secret, encoding);
			const type = secretBuffer[0];
			if (type == TYPE_FIDO2) {
				const f2m = KeyManager_1.Fido2Manager.fromSecret(secretBuffer.slice(1));
				return new VaultysId(f2m, void 0, type);
			} else if (type == TYPE_FIDO2PRF) {
				const f2m = KeyManager_1.Fido2PRFManager.fromSecret(secretBuffer.slice(1));
				return new VaultysId(f2m, void 0, type);
			} else if (secretBuffer.length === 73) {
				const pqm = KeyManager_1.DilithiumManager.fromSecret(secretBuffer.slice(1));
				return new VaultysId(pqm, void 0, type);
			} else if (secretBuffer.length === 84) {
				const pqm = KeyManager_1.HybridManager.fromSecret(secretBuffer.slice(1));
				return new VaultysId(pqm, void 0, type);
			} else if (secretBuffer.length === 77) {
				const km = KeyManager_1.Ed25519Manager.fromSecret(secretBuffer.slice(1));
				return new VaultysId(km, void 0, type);
			} else {
				const km = DeprecatedKeyManager_1.default.fromSecret(secretBuffer.slice(1));
				return new VaultysId(km, void 0, type);
			}
		}
		static async generatePerson(alg = "ed25519") {
			if (alg === "dilithium") {
				const km = await KeyManager_1.DilithiumManager.generate();
				return new VaultysId(km, void 0, TYPE_PERSON);
			} else if (alg === "dilithium_ed25519") {
				const km = await KeyManager_1.HybridManager.generate();
				return new VaultysId(km, void 0, TYPE_PERSON);
			} else {
				const km = await KeyManager_1.Ed25519Manager.generate();
				return new VaultysId(km, void 0, TYPE_PERSON);
			}
		}
		static async generateOrganization(alg = "ed25519") {
			if (alg === "dilithium") {
				const km = await KeyManager_1.DilithiumManager.generate();
				return new VaultysId(km, void 0, TYPE_ORGANIZATION);
			} else if (alg === "dilithium_ed25519") {
				const km = await KeyManager_1.HybridManager.generate();
				return new VaultysId(km, void 0, TYPE_ORGANIZATION);
			} else {
				const km = await KeyManager_1.Ed25519Manager.generate();
				return new VaultysId(km, void 0, TYPE_ORGANIZATION);
			}
		}
		static async generateMachine(alg = "ed25519") {
			if (alg === "dilithium") {
				const km = await KeyManager_1.DilithiumManager.generate();
				return new VaultysId(km, void 0, TYPE_MACHINE);
			} else if (alg === "dilithium_ed25519") {
				const km = await KeyManager_1.HybridManager.generate();
				return new VaultysId(km, void 0, TYPE_MACHINE);
			} else {
				const km = await KeyManager_1.Ed25519Manager.generate();
				return new VaultysId(km, void 0, TYPE_MACHINE);
			}
		}
		get relationshipCertificate() {
			return this.certificate;
		}
		getSecret(encoding = "hex") {
			return buffer_1.Buffer.concat([buffer_1.Buffer.from([this.type]), this.keyManager.getSecret()]).toString(encoding);
		}
		get fingerprint() {
			return buffer_1.Buffer.concat([buffer_1.Buffer.from([this.type]), (0, crypto_1.hash)("SHA224", this.keyManager.id)]).toString("hex").slice(0, 40).toUpperCase().match(/.{1,4}/g).join(" ");
		}
		get did() {
			return `did:vaultys:${buffer_1.Buffer.concat([buffer_1.Buffer.from([this.type]), (0, crypto_1.hash)("SHA224", this.keyManager.id)]).toString("hex").slice(0, 40)}`;
		}
		get didDocument() {
			return {
				"@context": ["https://www.w3.org/ns/did/v1", "https://w3id.org/security/suites/ed25519-2020/v1"],
				id: this.did,
				authentication: [{
					id: `${this.did}#keys-1`,
					type: this.keyManager.authType,
					controller: this.did,
					publicKeyMultibase: "m" + buffer_1.Buffer.from(this.keyManager.signer.publicKey).toString("base64")
				}],
				keyAgreement: [{
					id: `${this.did}#keys-2`,
					type: this.keyManager.encType,
					controller: this.did,
					publicKeyMultibase: "m" + buffer_1.Buffer.from(this.keyManager.cypher.publicKey).toString("base64")
				}]
			};
		}
		get id() {
			return buffer_1.Buffer.concat([buffer_1.Buffer.from([this.type]), this.keyManager.id]);
		}
		toVersion(v) {
			this.keyManager.version = v;
			return this;
		}
		get version() {
			return this.keyManager.version;
		}
		isHardware() {
			return this.type === TYPE_FIDO2 || this.type === TYPE_FIDO2PRF;
		}
		isMachine() {
			return this.type === TYPE_MACHINE;
		}
		isPerson() {
			return this.type === TYPE_PERSON;
		}
		getOTPHmac(timelock = 36e5) {
			const otp = Math.floor((/* @__PURE__ */ new Date()).getTime() / timelock);
			return this.keyManager.getSecretHash(buffer_1.Buffer.from(`OTP-${otp}`)).toString("hex");
		}
		getOTP(prefix = "password", timelock = 864e5) {
			if (this.certificate) {
				const otp = Math.floor((/* @__PURE__ */ new Date()).getTime() / timelock);
				const toHash = buffer_1.Buffer.concat([
					buffer_1.Buffer.from(prefix, "utf-8"),
					buffer_1.Buffer.from(this.certificate),
					buffer_1.Buffer.from([otp])
				]);
				return (0, crypto_1.hash)("SHA256", toHash).toString("hex");
			}
			throw new Error("no certificate, cannot derive OTP");
		}
		async performDiffieHellman(otherVaultysId) {
			return this.keyManager.performDiffieHellman(otherVaultysId.keyManager);
		}
		/**
		* Static method to perform a Diffie-Hellman key exchange between two VaultysId instances
		* @param vaultysId1 First VaultysId instance
		* @param vaultysId2 Second VaultysId instance
		* @returns A shared secret that both parties can derive
		*/
		static async diffieHellman(vaultysId1, vaultysId2) {
			return vaultysId1.performDiffieHellman(vaultysId2);
		}
		/**
		* Encrypt a message using DHIES for a recipient
		* @param message Message to encrypt
		* @param recipientId Recipient's VaultysId ID
		* @returns Encrypted message or null if encryption fails
		*/
		async dhiesEncrypt(message, recipientId) {
			let cleanId;
			if (typeof recipientId === "string") cleanId = buffer_1.Buffer.from(recipientId.slice(2), "hex");
			else cleanId = recipientId.slice(1);
			return this.keyManager.dhiesEncrypt(message, cleanId);
		}
		/**
		* Decrypt a message encrypted with DHIES
		* @param encryptedMessage Encrypted message from dhiesEncrypt
		* @returns Decrypted message as Buffer or null if decryption fails
		*/
		async dhiesDecrypt(encryptedMessage, senderId) {
			let cleanId;
			if (typeof senderId === "string") cleanId = buffer_1.Buffer.from(senderId.slice(2), "hex");
			else cleanId = senderId.slice(1);
			return this.keyManager.dhiesDecrypt(encryptedMessage, cleanId);
		}
		async signChallenge_v0(challenge, oldId) {
			if (typeof challenge == "string") challenge = buffer_1.Buffer.from(challenge, "hex");
			const result = (0, crypto_1.hash)("sha256", buffer_1.Buffer.concat([oldId, challenge]));
			const signature = await this.keyManager.sign(result);
			if (!signature) throw new Error("Could not sign challenge");
			else return signature;
		}
		verifyChallenge_v0(challenge, signature, userVerification, oldId) {
			if (typeof challenge == "string") challenge = buffer_1.Buffer.from(challenge, "hex");
			if (typeof signature == "string") signature = buffer_1.Buffer.from(signature, "hex");
			const result = (0, crypto_1.hash)("sha256", buffer_1.Buffer.concat([oldId, challenge]));
			return this.keyManager.verify(result, signature, userVerification);
		}
		async signChallenge(challenge) {
			if (typeof challenge == "string") challenge = buffer_1.Buffer.from(challenge, "hex");
			const result = (0, crypto_1.hash)("sha256", buffer_1.Buffer.concat([SIGN_INCIPIT, challenge]));
			const signature = await this.keyManager.sign(result);
			if (!signature) throw new Error("Could not sign challenge");
			else return signature;
		}
		verifyChallenge(challenge, signature, userVerification) {
			if (typeof challenge == "string") challenge = buffer_1.Buffer.from(challenge, "hex");
			if (typeof signature == "string") signature = buffer_1.Buffer.from(signature, "hex");
			const result = (0, crypto_1.hash)("sha256", buffer_1.Buffer.concat([SIGN_INCIPIT, challenge]));
			return this.keyManager.verify(result, signature, userVerification);
		}
		async signcrypt(plaintext, recipientIds) {
			return this.keyManager.signcrypt(plaintext, recipientIds.map((id) => {
				if (typeof id === "string") return buffer_1.Buffer.from(id.slice(2), "hex");
				else return id.slice(1);
			}));
		}
		static async encrypt(plaintext, recipientIds) {
			return CypherManager_1.default.encrypt(plaintext, recipientIds.map((id) => {
				if (typeof id === "string") return buffer_1.Buffer.from(id.slice(2), "hex");
				else return id.slice(1);
			}));
		}
		async decrypt(encryptedMessage, senderId) {
			let cleanId;
			if (senderId) {
				if (typeof senderId === "string") cleanId = buffer_1.Buffer.from(senderId.slice(2));
				else cleanId = senderId.subarray(1);
			}
			return this.keyManager.decrypt(encryptedMessage, cleanId);
		}
		async hmac(message) {
			return (await this.keyManager.getCypher()).hmac(message);
		}
	};
	VaultysId.createPublicKeyCredentialOptionsPQC = () => {
		const safari = /^((?!chrome|android).)*applewebkit/i.test(navigator.userAgent);
		return {
			challenge: (0, crypto_1.randomBytes)(32),
			rp: { name: "Vaultys ID" },
			user: {
				id: (0, crypto_1.randomBytes)(16),
				name: "Vaultys ID",
				displayName: "Vaultys Wallet ID"
			},
			attestation: safari ? "none" : "direct",
			authenticatorSelection: {
				authenticatorAttachment: "cross-platform",
				residentKey: "discouraged",
				userVerification: "preferred"
			},
			hints: ["security-key"],
			extensions: { prf: { eval: { first: buffer_1.Buffer.from("VaultysID salt", "utf-8") } } },
			pubKeyCredParams: [{
				type: "public-key",
				alg: pqCrypto_1.PQ_COSE_ALG.DILITHIUM5
			}]
		};
	};
	VaultysId.createPublicKeyCredentialCreationOptions = (passkey) => {
		const safari = /^((?!chrome|android).)*applewebkit/i.test(navigator.userAgent);
		const hint = passkey ? "client-device" : "security-key";
		return {
			challenge: (0, crypto_1.randomBytes)(32),
			rp: { name: "Vaultys ID" },
			user: {
				id: (0, crypto_1.randomBytes)(16),
				name: "Vaultys ID",
				displayName: "Vaultys Wallet ID"
			},
			attestation: safari ? "none" : "direct",
			authenticatorSelection: {
				authenticatorAttachment: passkey ? "platform" : "cross-platform",
				residentKey: passkey ? "required" : "discouraged",
				userVerification: "preferred"
			},
			hints: [hint],
			extensions: { prf: { eval: { first: buffer_1.Buffer.from("VaultysID salt", "utf-8") } } },
			pubKeyCredParams: [
				{
					type: "public-key",
					alg: -7
				},
				{
					type: "public-key",
					alg: -8
				},
				{
					type: "public-key",
					alg: -257
				}
			]
		};
	};
	exports.default = VaultysId;
}));
var require_MemoryChannel = /* @__PURE__ */ __commonJSMin(((exports, module, this$1) => {
	var __importDefault = this$1 && this$1.__importDefault || function(mod) {
		return mod && mod.__esModule ? mod : { "default": mod };
	};
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.MemoryChannel = void 0;
	exports.pipeChannels = pipeChannels;
	exports.unpipeChannels = unpipeChannels;
	exports.StreamChannel = StreamChannel;
	exports.convertWebWritableStreamToNodeWritable = convertWebWritableStreamToNodeWritable;
	exports.convertWebReadableStreamToNodeReadable = convertWebReadableStreamToNodeReadable;
	const cryptoChannel_1 = __importDefault(require_cryptoChannel());
	const stream_1 = __require("stream");
	const buffer_1 = require_buffer();
	/**
	* Pipes two channels together, creating a bidirectional flow where
	* messages sent to one channel are automatically forwarded to the other.
	* @param channel1 The first channel to connect
	* @param channel2 The second channel to connect
	* @returns A Promise that resolves when both channels close
	*/
	function pipeChannels(channel1, channel2) {
		let running = true;
		const pipe1to2 = async () => {
			try {
				await channel1.start();
				await channel2.start();
				console.log("pipe1to2");
				while (running) try {
					const data = await channel1.receive();
					console.log("pipe1to2", data);
					if (!running || data.length === 0) break;
					channel2.send(data);
				} catch (error) {
					if (running) console.error("Error in pipe1to2:", error);
					break;
				}
			} catch (error) {
				console.error("Fatal error in pipe1to2:", error);
			}
		};
		const pipe2to1 = async () => {
			try {
				while (running) {
					console.log("pipe2to1");
					try {
						const data = await channel2.receive();
						console.log("pipe2to1", data);
						if (!running || data.length === 0) break;
						channel1.send(data);
					} catch (error) {
						if (running) console.error("Error in pipe2to1:", error);
						break;
					}
				}
			} catch (error) {
				console.error("Fatal error in pipe2to1:", error);
			}
		};
		pipe1to2();
		pipe2to1();
		return async () => {
			running = false;
			await Promise.all([channel1.close(), channel2.close()]);
		};
	}
	/**
	* Utility function that stops an active channel pipe
	* @param channel1 The first channel in the pipe
	* @param channel2 The second channel in the pipe
	*/
	async function unpipeChannels(channel1, channel2) {
		await Promise.all([channel1.close(), channel2.close()]);
	}
	function StreamChannel(channel) {
		const onData = async (callback) => {
			let message = await channel.receive();
			while (message) {
				callback(message);
				if (message.toString("utf-8") === "EOF") return;
				message = await channel.receive();
			}
		};
		const getWriteStream = () => {
			return new stream_1.Stream.Writable({ write: (chunk, encoding, done) => {
				channel.send(chunk);
				done();
			} });
		};
		const upload = async (stream) => {
			return new Promise((resolve) => {
				const writeStream = getWriteStream();
				stream.pipe(writeStream).once("finish", () => {
					channel.send(buffer_1.Buffer.from("EOF", "utf-8"));
					writeStream.end();
					resolve();
				});
			});
		};
		const uploadData = async (data) => {
			const stream = stream_1.Readable.from(data);
			await upload(stream);
		};
		const download = async (stream) => {
			const readStream = getReadStream();
			const result = new Promise((resolve) => readStream.on("end", () => {
				resolve();
			}));
			readStream.pipe(stream);
			await result;
		};
		const downloadData = async () => {
			const readStream = getReadStream();
			const chunks = [];
			const result = new Promise((resolve) => readStream.on("end", () => {
				resolve(buffer_1.Buffer.concat(chunks));
			}));
			const stream = new stream_1.Stream.Writable({ write: (chunk, encoding, done) => {
				chunks.push(chunk);
				done();
			} });
			readStream.pipe(stream);
			return result;
		};
		const getReadStream = () => {
			let push;
			let temp;
			const stream = new stream_1.Stream.Readable({ read() {
				push = (data) => this.push(data);
			} });
			onData((buf) => {
				if (buf.length === 3 && buf.toString("utf-8") === "EOF" && push) {
					temp && push(temp);
					push(null);
					stream.destroy();
				}
				temp = temp ? buffer_1.Buffer.concat([temp, buf]) : buf;
				if (push) {
					!push(temp) && (push = null);
					temp = null;
				}
			});
			return stream;
		};
		return {
			getReadStream,
			getWriteStream,
			upload,
			uploadData,
			download,
			downloadData
		};
	}
	function convertWebWritableStreamToNodeWritable(webWritableStream) {
		const writer = webWritableStream.getWriter();
		return new stream_1.Writable({
			async write(chunk, encoding, callback) {
				try {
					await writer.write(chunk);
					writer.releaseLock();
					callback();
				} catch (error) {
					callback();
				}
			},
			async final(callback) {
				try {
					const writer = webWritableStream.getWriter();
					await writer.close();
					writer.releaseLock();
					callback();
				} catch (error) {
					callback();
				}
			},
			async destroy(error, callback) {
				try {
					const writer = webWritableStream.getWriter();
					await writer.abort(error);
					writer.releaseLock();
					callback(error);
				} catch (abortError) {
					callback(null);
				}
			}
		});
	}
	function convertWebReadableStreamToNodeReadable(webReadableStream) {
		const reader = webReadableStream.getReader();
		return new stream_1.Readable({ async read() {
			try {
				while (true) {
					const { done, value } = await reader.read();
					if (done) {
						this.push(null);
						break;
					}
					this.push(buffer_1.Buffer.from(value));
				}
			} catch (error) {
				this.destroy();
			}
		} });
	}
	exports.MemoryChannel = class MemoryChannel {
		constructor() {
			this.messageQueue = [];
			this.waitingResolvers = [];
			this.connected = false;
			this.connectedCallbacks = [];
			this.closed = false;
		}
		setChannel(chan, name) {
			this.name = name;
			this.otherend = chan;
		}
		static createBidirectionnal() {
			const input = new MemoryChannel();
			const output = new MemoryChannel();
			input.setChannel(output);
			output.setChannel(input);
			return input;
		}
		onConnected(callback) {
			if (this.connected) callback();
			else this.connectedCallbacks.push(callback);
		}
		static createEncryptedBidirectionnal(key = cryptoChannel_1.default.generateKey()) {
			const input = cryptoChannel_1.default.encryptChannel(new MemoryChannel(), key);
			const output = cryptoChannel_1.default.encryptChannel(new MemoryChannel(), key);
			input.setChannel(output);
			output.setChannel(input);
			return input;
		}
		getConnectionString() {
			return "vaultys://memory";
		}
		fromConnectionString(string) {
			return string === "vaultys://memory" ? new MemoryChannel() : null;
		}
		setLogger(logger) {
			this.logger = logger;
		}
		setInjector(injector) {
			this.injector = injector;
		}
		async start() {
			this.connected = true;
			this.connectedCallbacks.forEach((callback) => callback());
			this.connectedCallbacks = [];
		}
		async send(data) {
			if (this.closed) throw new Error("Cannot send on closed channel");
			if (!this.otherend) throw new Error("No other end connected to this channel");
			if (this.logger) this.logger(data);
			let processedData = data;
			if (this.injector) processedData = await this.injector(data);
			if (!this.connected) await this.start();
			this.otherend.deliverMessage(processedData);
		}
		deliverMessage(data) {
			if (this.waitingResolvers.length > 0) this.waitingResolvers.shift()(data);
			else this.messageQueue.push(data);
		}
		async receive() {
			if (this.closed) throw new Error("Cannot receive on closed channel");
			if (this.messageQueue.length > 0) return this.messageQueue.shift();
			return new Promise((resolve) => {
				this.waitingResolvers.push(resolve);
			});
		}
		async close() {
			this.closed = true;
			while (this.waitingResolvers.length > 0) this.waitingResolvers.shift()(buffer_1.Buffer.alloc(0));
			this.messageQueue = [];
		}
	};
}));
var require_MemoryStorage = /* @__PURE__ */ __commonJSMin(((exports) => {
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.storagify = exports.MessagePackStore = exports.MemoryStore = exports.MessagePackStorage = exports.LocalStorage = exports.MemoryStorage = exports.deserialize = exports.serialize = void 0;
	const msgpack_1 = require_dist_cjs();
	const buffer_1 = require_buffer();
	const replacer = (key, value) => {
		if (!value) return value;
		if (key === "certificate") return "_bx_" + buffer_1.Buffer.from(value).toString("base64");
		if (key === "publicKey") return "_bx_" + buffer_1.Buffer.from(value).toString("base64");
		if (key === "secretKey") return "_bx_" + buffer_1.Buffer.from(value).toString("base64");
		if (value.constructor.name === "Buffer") return "_bx_" + value.toString("base64");
		if (value.type === "Buffer") return "_bx_" + buffer_1.Buffer.from(value.data).toString("base64");
		if (value.constructor.name === "Array" || value.constructor.name === "Uint8Array") return "_bx_" + buffer_1.Buffer.from(value).toString("base64");
		return value;
	};
	const reviver = (key, value) => {
		if (typeof value === "string") {
			if (value.startsWith("__C__")) return buffer_1.Buffer.from(value.slice(5), "base64");
			if (value.startsWith("_bx_")) return buffer_1.Buffer.from(value.slice(4), "base64");
		}
		return value;
	};
	const serialize = (data) => JSON.stringify(data, replacer);
	exports.serialize = serialize;
	const deserialize = (string) => JSON.parse(string, reviver);
	exports.deserialize = deserialize;
	const MemoryStorage = (save) => {
		let data = {};
		if (!save) save = () => (0, exports.serialize)(data);
		return (0, exports.storagify)(data, save, () => "");
	};
	exports.MemoryStorage = MemoryStorage;
	const LocalStorage = (key = "vaultysStorage") => {
		let data = {};
		if (!localStorage[key]) localStorage[key] = "{}";
		else data = (0, exports.deserialize)(localStorage[key]);
		return (0, exports.storagify)(data, () => localStorage.setItem(key, (0, exports.serialize)(data)), () => localStorage.removeItem(key));
	};
	exports.LocalStorage = LocalStorage;
	const MessagePackStorage = (key = "vaultysStorage") => {
		let data = {};
		if (!localStorage[key]) localStorage[key] = buffer_1.Buffer.from((0, msgpack_1.encode)({})).toString("base64");
		else data = (0, msgpack_1.decode)(localStorage[key]);
		return (0, exports.storagify)(data, () => localStorage.setItem(key, buffer_1.Buffer.from((0, msgpack_1.encode)(data)).toString("base64")), () => localStorage.removeItem(key));
	};
	exports.MessagePackStorage = MessagePackStorage;
	var IStore = class IStore {
		constructor(object) {
			this._raw = object;
		}
		save() {}
		destroy() {}
		toString() {
			return buffer_1.Buffer.from((0, msgpack_1.encode)(this._raw)).toString("base64");
		}
		toJSON() {
			return (0, msgpack_1.decode)((0, msgpack_1.encode)(this._raw));
		}
		fromJSON(object, s, d) {
			return new IStore(object);
		}
		fromString(string, s, d) {
			return new IStore((0, msgpack_1.decode)(buffer_1.Buffer.from(string, "base64")));
		}
		set(key, value) {
			this._raw[key] = value;
		}
		delete(key) {
			delete this._raw[key];
		}
		get(key) {
			return this._raw[key];
		}
		list() {
			return Object.keys(this._raw).filter((k) => !k.startsWith("!"));
		}
		listSubstores() {
			return Object.keys(this._raw).filter((k) => k.startsWith("!")).map((k) => k.slice(1));
		}
		deleteSubstore(key) {
			delete this._raw["!" + key];
		}
		renameSubstore(oldname, newname) {
			if (oldname === newname || !!this._raw["!" + newname]) return;
			this._raw["!" + newname] = this._raw["!" + oldname];
			delete this._raw["!" + oldname];
		}
		substore(key) {
			if (!this._raw["!" + key]) this._raw["!" + key] = {};
			return new IStore(this._raw["!" + key]);
		}
	};
	var MemoryStore = class extends IStore {};
	exports.MemoryStore = MemoryStore;
	var MessagePackStore = class extends IStore {};
	exports.MessagePackStore = MessagePackStore;
	const storagify = (jsonObject, save = () => {}, destroy = () => {}) => {
		const result = { _raw: jsonObject };
		return {
			...result,
			destroy,
			save,
			toString: () => (0, exports.serialize)(result._raw),
			toJSON: () => (0, exports.deserialize)((0, exports.serialize)(result._raw)),
			fromJSON: (object, s, d) => (0, exports.storagify)(object, s, d),
			fromString: (string, s, d) => (0, exports.storagify)((0, exports.deserialize)(string), s, d),
			set: (key, value) => result._raw[key] = value,
			delete: (key) => delete result._raw[key],
			get: (key) => result._raw[key],
			list: () => Object.keys(result._raw).filter((k) => !k.startsWith("!")),
			listSubstores: () => Object.keys(result._raw).filter((k) => k.startsWith("!")).map((k) => k.slice(1)),
			deleteSubstore: (key) => delete result._raw["!" + key],
			renameSubstore: (oldname, newname) => {
				if (oldname === newname || !!result._raw["!" + newname]) return;
				result._raw["!" + newname] = result._raw["!" + oldname];
				delete result._raw["!" + oldname];
			},
			substore: (key) => {
				if (!result._raw["!" + key]) result._raw["!" + key] = {};
				return (0, exports.storagify)(result._raw["!" + key], save, destroy);
			}
		};
	};
	exports.storagify = storagify;
}));
export { require_DeprecatedKeyManager as a, require_KeyManager as i, require_MemoryChannel as n, require_VaultysId as r, require_MemoryStorage as t };
