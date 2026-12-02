import { a as __toCommonJS, i as __require, t as __commonJSMin } from "./rolldown-runtime-TCK6c26A.mjs";
import { t as require_dist_cjs } from "./vendor-m9dAjZ7B.mjs";
import { o as require_nacl_fast } from "./vendor-CONma5yo.mjs";
import { t as require_buffer } from "./vendor-CgVuYP4d.mjs";
import { d as hmac_exports, f as init_hmac, h as sha2_exports, p as init_sha2 } from "./vendor-DT7oUrxM.mjs";
import { n as ml_dsa_exports, t as init_ml_dsa } from "./vendor-C3RrP1bu.mjs";
import { n as nist_exports, t as init_nist } from "./vendor-DsDKH1n1.mjs";
import { n as init_ed25519, t as ed25519_exports } from "./vendor-B0p2D2dt.mjs";
import { l as require_cbor } from "./vendor-Br1eYwJf.mjs";
import { n as require_IdManager } from "./vendor-7c0U6aNZ.mjs";
var require_crypto = /* @__PURE__ */ __commonJSMin(((exports, module, this$4) => {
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
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.secureErase = exports.fromUTF8 = exports.fromHex = exports.fromBase64 = exports.toUTF8 = exports.toHex = exports.toBase64 = exports.secretbox = exports.randomBytes = exports.hmac = exports.hash = exports.Buffer = void 0;
	const tweetnacl_1 = __importStar(require_nacl_fast());
	const buffer_1 = require_buffer();
	Object.defineProperty(exports, "Buffer", {
		enumerable: true,
		get: function() {
			return buffer_1.Buffer;
		}
	});
	const sha2_js_1 = (init_sha2(), __toCommonJS(sha2_exports));
	const hmac_js_1 = (init_hmac(), __toCommonJS(hmac_exports));
	const getAlgorithm = (alg) => {
		const cleanAlg = alg.replaceAll("-", "").toLowerCase();
		if (cleanAlg === "sha256") return sha2_js_1.sha256;
		if (cleanAlg === "sha512") return sha2_js_1.sha512;
		if (cleanAlg === "sha224") return sha2_js_1.sha224;
		return sha2_js_1.sha256;
	};
	const _randomBytes = (size) => buffer_1.Buffer.from((0, tweetnacl_1.randomBytes)(size));
	exports.randomBytes = _randomBytes;
	const hash = (alg, buffer) => buffer_1.Buffer.from(getAlgorithm(alg).create().update(buffer).digest());
	exports.hash = hash;
	const _hmac = (alg, key, data) => buffer_1.Buffer.from((0, hmac_js_1.hmac)(getAlgorithm(alg), key, typeof data === "string" ? buffer_1.Buffer.from(data, "utf8") : data));
	exports.hmac = _hmac;
	exports.secretbox = tweetnacl_1.default.secretbox;
	const toBase64 = (bufferLike) => buffer_1.Buffer.from(bufferLike).toString("base64");
	exports.toBase64 = toBase64;
	const toHex = (bufferLike) => buffer_1.Buffer.from(bufferLike).toString("hex");
	exports.toHex = toHex;
	const toUTF8 = (bufferLike) => buffer_1.Buffer.from(bufferLike).toString("utf-8");
	exports.toUTF8 = toUTF8;
	const fromBase64 = (string) => buffer_1.Buffer.from(string, "base64");
	exports.fromBase64 = fromBase64;
	const fromHex = (string) => buffer_1.Buffer.from(string, "hex");
	exports.fromHex = fromHex;
	const fromUTF8 = (string) => buffer_1.Buffer.from(string, "utf-8");
	exports.fromUTF8 = fromUTF8;
	const secureErase = (buffer) => {
		for (let i = 0; i < buffer.length; i++) buffer[i] = 0;
	};
	exports.secureErase = secureErase;
}));
var require_pqCrypto = /* @__PURE__ */ __commonJSMin(((exports) => {
	/**
	* Post-Quantum Cryptography Operations
	*
	* This file contains implementations for post-quantum cryptographic algorithms
	* starting with DILITHIUM for digital signatures.
	*/
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.PQ_COSE_KEY_PARAMS = exports.PQ_COSE_KEY_TYPE = exports.PQ_COSE_ALG = void 0;
	exports.generateDilithiumKeyPair = generateDilithiumKeyPair;
	exports.signDilithium = signDilithium;
	exports.verifyDilithium = verifyDilithium;
	exports.createDilithiumCoseKey = createDilithiumCoseKey;
	exports.getDilithiumKeyInfo = getDilithiumKeyInfo;
	const ml_dsa_js_1 = (init_ml_dsa(), __toCommonJS(ml_dsa_exports));
	const buffer_1 = require_buffer();
	const crypto_1 = require_crypto();
	/**
	* COSE algorithm identifiers for post-quantum algorithms
	* Note: These values are provisional and may need to be updated as standards evolve
	*/
	exports.PQ_COSE_ALG = {
		DILITHIUM2: -46,
		DILITHIUM3: -47,
		DILITHIUM5: -48
	};
	/**
	* COSE key type for DILITHIUM
	*/
	exports.PQ_COSE_KEY_TYPE = { DILITHIUM: 4 };
	/**
	* COSE key parameter identifiers for DILITHIUM
	*/
	exports.PQ_COSE_KEY_PARAMS = {
		DILITHIUM_MODE: -100,
		DILITHIUM_PK: -101,
		DILITHIUM_SK: -102
	};
	/**
	* Generate a DILITHIUM Level 2 key pair
	* @returns Promise resolving to an object containing the key pair
	*/
	function generateDilithiumKeyPair(seed) {
		if (!seed) seed = (0, crypto_1.randomBytes)(32);
		const keyPair = ml_dsa_js_1.ml_dsa87.keygen(seed);
		return {
			publicKey: buffer_1.Buffer.from(keyPair.publicKey),
			secretKey: buffer_1.Buffer.from(keyPair.secretKey)
		};
	}
	/**
	* Sign a message using DILITHIUM Level 2
	* @param message - The message to sign
	* @param privateKey - The DILITHIUM private key
	* @returns Promise resolving to signature as Uint8Array
	*/
	function signDilithium(message, secretKey) {
		return buffer_1.Buffer.from(ml_dsa_js_1.ml_dsa87.sign(message, secretKey));
	}
	/**
	* Verify a DILITHIUM Level 2 signature
	* @param message - The original message
	* @param signature - The signature to verify
	* @param publicKey - The DILITHIUM public key
	* @returns Promise resolving to boolean indicating if signature is valid
	*/
	function verifyDilithium(message, signature, publicKey) {
		return ml_dsa_js_1.ml_dsa87.verify(signature, message, publicKey);
	}
	/**
	* Create a COSE key representation for a DILITHIUM public key
	* @param publicKey - The DILITHIUM public key
	* @returns Map representing the COSE key
	*/
	function createDilithiumCoseKey(publicKey) {
		const coseKey = /* @__PURE__ */ new Map();
		coseKey.set(1, exports.PQ_COSE_KEY_TYPE.DILITHIUM);
		coseKey.set(3, exports.PQ_COSE_ALG.DILITHIUM5);
		coseKey.set(exports.PQ_COSE_KEY_PARAMS.DILITHIUM_MODE, 5);
		coseKey.set(exports.PQ_COSE_KEY_PARAMS.DILITHIUM_PK, publicKey);
		return coseKey;
	}
	/**
	* Get key size information for DILITHIUM
	* @returns Object with key size information
	*/
	function getDilithiumKeyInfo() {
		return {
			publicKeySize: 2592,
			secretKeySize: 4896,
			signatureSize: 4627
		};
	}
}));
var require_SoftCredentials = /* @__PURE__ */ __commonJSMin(((exports, module, this$3) => {
	var __importDefault = this$3 && this$3.__importDefault || function(mod) {
		return mod && mod.__esModule ? mod : { "default": mod };
	};
	Object.defineProperty(exports, "__esModule", { value: true });
	const buffer_1 = require_buffer();
	const crypto_1 = require_crypto();
	const cbor_1 = __importDefault(require_cbor());
	const ed25519_js_1 = (init_ed25519(), __toCommonJS(ed25519_exports));
	const nist_js_1 = (init_nist(), __toCommonJS(nist_exports));
	const pqCrypto_1 = require_pqCrypto();
	const credentials = {};
	const COSEKEYS = {
		kty: 1,
		alg: 3,
		crv: -1,
		x: -2,
		y: -3,
		n: -1,
		e: -2
	};
	const COSEKTY = {
		OKP: 1,
		EC2: 2,
		RSA: 3,
		DILITHIUM: pqCrypto_1.PQ_COSE_KEY_TYPE.DILITHIUM
	};
	const COSECRV = {
		1: nist_js_1.p256,
		2: nist_js_1.p384,
		3: nist_js_1.p521
	};
	const COSEALGHASH = {
		"-257": "SHA-256",
		"-258": "SHA-384",
		"-259": "SHA-512",
		"-65535": "SHA-1",
		"-39": "SHA-512",
		"-38": "SHA-384",
		"-37": "SHA-256",
		"-260": "SHA-256",
		"-261": "SHA-512",
		"-7": "SHA-256",
		"-36": "SHA-512",
		[pqCrypto_1.PQ_COSE_ALG.DILITHIUM5.toString()]: "SHA-256"
	};
	const hash = (alg, message) => (0, crypto_1.hash)(alg.replace("-", ""), message);
	const parseAuthData = (buffer) => {
		const rpIdHash = buffer.slice(0, 32);
		buffer = buffer.slice(32);
		const flagsBuf = buffer.slice(0, 1);
		buffer = buffer.slice(1);
		const flagsInt = flagsBuf[0];
		const flags = {
			up: !!(flagsInt & 1),
			uv: !!(flagsInt & 4),
			at: !!(flagsInt & 64),
			ed: !!(flagsInt & 128),
			flagsInt
		};
		const counterBuf = buffer.slice(0, 4);
		buffer = buffer.slice(4);
		const counter = counterBuf.readUInt32BE(0);
		let aaguid = void 0;
		let credID = void 0;
		let COSEPublicKey = void 0;
		let extensionData = void 0;
		if (flags.at) {
			aaguid = buffer.slice(0, 16);
			buffer = buffer.slice(16);
			const credIDLenBuf = buffer.slice(0, 2);
			buffer = buffer.slice(2);
			const credIDLen = credIDLenBuf.readUInt16BE(0);
			credID = buffer.slice(0, credIDLen);
			buffer = buffer.slice(credIDLen);
			const decoded = cbor_1.default.decodeFirstSync(buffer, { extendedResults: true });
			COSEPublicKey = buffer.slice(0, decoded.length);
			if (flags.ed) extensionData = buffer.slice(decoded.length);
		}
		return {
			rpIdHash,
			flagsBuf,
			flags,
			counter,
			counterBuf,
			aaguid,
			credID,
			COSEPublicKey,
			extensionData
		};
	};
	const verifyPackedAttestation = (response, userVerification = false) => {
		const attestationBuffer = buffer_1.Buffer.from(response.attestationObject);
		const attestationStruct = cbor_1.default.decodeAllSync(attestationBuffer)[0];
		if (attestationStruct.fmt == "none") return false;
		const authDataStruct = parseAuthData(attestationStruct.authData);
		if (!authDataStruct.flags.up) return false;
		if (userVerification && !authDataStruct.flags.uv) return false;
		const clientDataHashBuf = hash("sha256", buffer_1.Buffer.from(response.clientDataJSON));
		const dataBuffer = buffer_1.Buffer.concat([attestationStruct.authData, clientDataHashBuf]);
		const signature = attestationStruct.attStmt.sig;
		let signatureIsValid = false;
		if (attestationStruct.attStmt.ecdaaKeyId) throw new Error("ECDAA IS NOT SUPPORTED!");
		else {
			const pubKeyCose = cbor_1.default.decodeAllSync(authDataStruct.COSEPublicKey)[0];
			const hashAlg = COSEALGHASH[pubKeyCose.get(COSEKEYS.alg)];
			const data = hash(hashAlg, dataBuffer);
			if (pubKeyCose.get(COSEKEYS.kty) === COSEKTY.EC2) {
				const x = pubKeyCose.get(COSEKEYS.x);
				const y = pubKeyCose.get(COSEKEYS.y);
				const pubKey = buffer_1.Buffer.concat([
					buffer_1.Buffer.from([4]),
					x,
					y
				]);
				signatureIsValid = COSECRV[pubKeyCose.get(COSEKEYS.crv)].verify(signature, data, pubKey, { format: "der" });
			} else if (pubKeyCose.get(COSEKEYS.kty) === COSEKTY.OKP) {
				const x = pubKeyCose.get(COSEKEYS.x);
				signatureIsValid = ed25519_js_1.ed25519.verify(signature, data, x);
			} else return false;
		}
		if (!signatureIsValid) throw new Error("Failed to verify the signature!");
		return true;
	};
	const verifyECDSA = (data, publicKey, signature) => {
		return nist_js_1.p256.verify(signature, data, publicKey, {
			format: signature.length === 64 ? "compact" : "der",
			lowS: false
		});
	};
	const verifyEdDSA = (data, publicKey, signature) => {
		return ed25519_js_1.ed25519.verify(signature, data, publicKey);
	};
	exports.default = class SoftCredentials {
		constructor() {
			this.signCount = 0;
			this.rawId = (0, crypto_1.randomBytes)(32);
			this.aaguid = buffer_1.Buffer.alloc(16);
		}
		static createRequest(alg, prf = false) {
			const result = { publicKey: {
				challenge: buffer_1.Buffer.from((0, crypto_1.randomBytes)(32).toString("base64")),
				rp: {
					name: "Vaultys ID",
					id: "Vaultys ID"
				},
				user: {
					id: buffer_1.Buffer.from("Vaultys Wallet ID", "utf8"),
					name: "Vaultys Wallet ID",
					displayName: "Vaultys Wallet ID"
				},
				pubKeyCredParams: [{
					type: "public-key",
					alg
				}]
			} };
			if (prf) result.publicKey.extensions = { prf: { eval: { first: (0, crypto_1.randomBytes)(32) } } };
			return result;
		}
		static async create(options, origin = "test") {
			const credential = new SoftCredentials();
			const publicKey = options.publicKey;
			credential.options = publicKey;
			credential.rpId = publicKey.rp.id || publicKey.rp.name;
			credential.userHandle = buffer_1.Buffer.from(publicKey.user.id.toString(), "base64");
			credentials[credential.rawId.toString("base64")] = credential;
			if (publicKey.pubKeyCredParams.some((param) => param.alg === pqCrypto_1.PQ_COSE_ALG.DILITHIUM5)) credential.alg = pqCrypto_1.PQ_COSE_ALG.DILITHIUM5;
			else credential.alg = publicKey.pubKeyCredParams[0].alg;
			if (credential.alg === -8) {
				const random = ed25519_js_1.ed25519.utils.randomSecretKey();
				credential.keyPair = {
					privateKey: random,
					publicKey: ed25519_js_1.ed25519.getPublicKey(random),
					algorithm: "EdDSA"
				};
				credential.coseKey = /* @__PURE__ */ new Map();
				credential.coseKey.set(1, 1);
				credential.coseKey.set(3, -8);
				credential.coseKey.set(-1, 6);
				const x = credential.keyPair.publicKey.slice(0, 32);
				credential.coseKey.set(-2, x);
			} else if (credential.alg === -7) {
				const random = nist_js_1.p256.utils.randomSecretKey();
				credential.keyPair = {
					privateKey: random,
					publicKey: nist_js_1.p256.getPublicKey(random, false),
					algorithm: "ES256"
				};
				credential.coseKey = /* @__PURE__ */ new Map();
				credential.coseKey.set(1, 2);
				credential.coseKey.set(3, -7);
				credential.coseKey.set(-1, 6);
				const x = credential.keyPair.publicKey.slice(1, 33);
				const y = credential.keyPair.publicKey.slice(33);
				credential.coseKey.set(-2, x);
				credential.coseKey.set(-3, y);
			} else if (credential.alg === pqCrypto_1.PQ_COSE_ALG.DILITHIUM5) {
				const { publicKey: dilithiumPk, secretKey: dilithiumSk } = (0, pqCrypto_1.generateDilithiumKeyPair)();
				credential.keyPair = {
					privateKey: dilithiumSk,
					publicKey: dilithiumPk,
					algorithm: "DILITHIUM2",
					isDILITHIUM: true
				};
				credential.coseKey = (0, pqCrypto_1.createDilithiumCoseKey)(dilithiumPk);
			}
			const clientData = {
				type: "webauthn.create",
				challenge: publicKey.challenge,
				origin
			};
			const rpIdHash = (0, crypto_1.hash)("sha256", buffer_1.Buffer.from(credential.rpId, "ascii"));
			const flags = buffer_1.Buffer.from("41", "hex");
			const signCount = buffer_1.Buffer.allocUnsafe(4);
			signCount.writeUInt32BE(credential.signCount, 0);
			const rawIdLength = buffer_1.Buffer.allocUnsafe(2);
			rawIdLength.writeUInt16BE(credential.rawId.length, 0);
			const coseKey = cbor_1.default.encode(credential.coseKey);
			const attestationObject = {
				authData: buffer_1.Buffer.concat([
					rpIdHash,
					flags,
					signCount,
					credential.aaguid,
					rawIdLength,
					credential.rawId,
					coseKey
				]),
				fmt: "none",
				attStmt: {}
			};
			return {
				id: credential.rawId.toString("base64"),
				rawId: credential.rawId,
				authenticatorAttachment: null,
				type: "public-key",
				getClientExtensionResults: () => {
					if (publicKey.extensions?.prf?.eval?.first) return { prf: { enabled: true } };
					else return {};
				},
				toJSON() {},
				response: {
					clientDataJSON: buffer_1.Buffer.from(JSON.stringify(clientData), "utf-8"),
					attestationObject: cbor_1.default.encode(attestationObject),
					getTransports: () => ["usb", "hybrid"],
					getAuthenticatorData: () => attestationObject.authData,
					getPublicKey: () => coseKey,
					getPublicKeyAlgorithm: () => -7
				}
			};
		}
		static simpleVerify(COSEPublicKey, response, userVerification = false) {
			const ckey = cbor_1.default.decode(COSEPublicKey, { extendedResults: true }).value;
			const authenticatorData = buffer_1.Buffer.from(response.authenticatorData);
			const clientDataJSON = buffer_1.Buffer.from(response.clientDataJSON);
			const signature = buffer_1.Buffer.from(response.signature);
			const flagsInt = authenticatorData[32];
			if (!(userVerification ? !!(flagsInt & 4) : !!(flagsInt & 1))) return false;
			const hash = (0, crypto_1.hash)("sha256", clientDataJSON);
			const data = buffer_1.Buffer.concat([authenticatorData, hash]);
			if (ckey.get(1) == 1) {
				const x = ckey.get(-2);
				return verifyEdDSA(data, x, signature);
			} else if (ckey.get(1) == 2) {
				const x = ckey.get(-2);
				const y = ckey.get(-3);
				const pubKey = buffer_1.Buffer.concat([
					buffer_1.Buffer.from("04", "hex"),
					x,
					y
				]);
				return verifyECDSA(data, pubKey, signature);
			} else if (ckey.get(1) === COSEKTY.DILITHIUM) {
				const publicKey = ckey.get(pqCrypto_1.PQ_COSE_KEY_PARAMS.DILITHIUM_PK);
				return (0, pqCrypto_1.verifyDilithium)(data, signature, publicKey);
			}
			return false;
		}
		static getCOSEPublicKey(attestation) {
			const response = attestation.response;
			const ato = cbor_1.default.decode(response.attestationObject);
			return parseAuthData(ato.authData).COSEPublicKey;
		}
		static verifyPackedAttestation(attestation, userVerification = false) {
			return verifyPackedAttestation(attestation, userVerification);
		}
		static async verify(attestation, assertion, userVerifiation = false) {
			const hash = (0, crypto_1.hash)("sha256", buffer_1.Buffer.from(assertion.response.clientDataJSON));
			const ass = assertion.response;
			const att = attestation.response;
			let data = buffer_1.Buffer.concat([buffer_1.Buffer.from(ass.authenticatorData), hash]);
			const ato = cbor_1.default.decode(att.attestationObject);
			const authData = parseAuthData(ato.authData);
			if (!authData.flags.up) return false;
			if (userVerifiation && !authData.flags.uv || !authData.COSEPublicKey) return false;
			const ckey = cbor_1.default.decode(authData.COSEPublicKey);
			if (ckey.get(3) == -7) data = (0, crypto_1.hash)("sha256", data);
			const keyType = ckey.get(1);
			if (keyType === 1) {
				const x = ckey.get(-2);
				return verifyEdDSA(data, x, buffer_1.Buffer.from(ass.signature));
			} else if (keyType === 2) {
				const x = ckey.get(-2);
				const y = ckey.get(-3);
				const pubKey = buffer_1.Buffer.concat([
					buffer_1.Buffer.from("04", "hex"),
					x,
					y
				]);
				return verifyECDSA(data, pubKey, buffer_1.Buffer.from(ass.signature));
			} else if (keyType === COSEKTY.DILITHIUM) {
				const publicKey = ckey.get(pqCrypto_1.PQ_COSE_KEY_PARAMS.DILITHIUM_PK);
				return (0, pqCrypto_1.verifyDilithium)(data, buffer_1.Buffer.from(ass.signature), publicKey);
			}
			return false;
		}
		static extractChallenge(clientDataJSON) {
			if (!clientDataJSON || !(clientDataJSON instanceof ArrayBuffer) && !ArrayBuffer.isView(clientDataJSON)) throw new Error("clientDataJSON is not a byte buffer, got " + Object.prototype.toString.call(clientDataJSON));
			const clientData = JSON.parse(buffer_1.Buffer.from(clientDataJSON).toString("utf-8"));
			const m = clientData.challenge.length % 4;
			return clientData.challenge.replace(/-/g, "+").replace(/_/g, "/").padEnd(clientData.challenge.length + (m === 0 ? 0 : 4 - m), "=");
		}
		static async get({ publicKey }, origin = "test") {
			if (!publicKey.allowCredentials) throw new Error();
			const id = buffer_1.Buffer.from(publicKey.allowCredentials[0].id).toString("base64");
			const credential = credentials[id];
			credential.signCount += 1;
			const clientData = {
				type: "webauthn.get",
				challenge: buffer_1.Buffer.from(publicKey.challenge).toString("base64"),
				origin
			};
			const clientDataHash = (0, crypto_1.hash)("sha256", (0, crypto_1.fromUTF8)(JSON.stringify(clientData)));
			const rpIdHash = (0, crypto_1.hash)("sha256", buffer_1.Buffer.from(credential.rpId, "utf-8"));
			const flags = buffer_1.Buffer.from("05", "hex");
			const signCount = buffer_1.Buffer.allocUnsafe(4);
			signCount.writeUInt32BE(credential.signCount, 0);
			const authenticatorData = buffer_1.Buffer.concat([
				rpIdHash,
				flags,
				signCount
			]);
			const toSign = buffer_1.Buffer.concat([authenticatorData, clientDataHash]);
			let signature = /* @__PURE__ */ new Uint8Array();
			if (credential.alg === -7) {
				const sig = nist_js_1.p256.Signature.fromBytes(nist_js_1.p256.sign(toSign, credential.keyPair.privateKey, { prehash: true }), "compact");
				signature = (sig.hasHighS() ? sig : new nist_js_1.p256.Signature(sig.r, nist_js_1.p256.Point.Fn.ORDER - sig.s)).toBytes("der");
			} else if (credential.alg === -8) signature = ed25519_js_1.ed25519.sign(toSign, credential.keyPair.privateKey);
			else if (credential.alg === pqCrypto_1.PQ_COSE_ALG.DILITHIUM5) signature = (0, pqCrypto_1.signDilithium)(toSign, credential.keyPair.privateKey);
			return {
				id,
				rawId: buffer_1.Buffer.from(id, "base64").buffer,
				type: "public-key",
				authenticatorAttachment: null,
				getClientExtensionResults: () => {
					if (publicKey.extensions?.prf?.eval?.first) return { prf: { results: { first: hash("sha256", publicKey.extensions?.prf?.eval?.first) } } };
					else return {};
				},
				toJSON() {},
				response: {
					authenticatorData,
					clientDataJSON: buffer_1.Buffer.from(JSON.stringify(clientData), "utf-8"),
					signature,
					userHandle: credential.userHandle
				}
			};
		}
	};
}));
var require_webauthn = /* @__PURE__ */ __commonJSMin(((exports, module, this$2) => {
	var __classPrivateFieldSet = this$2 && this$2.__classPrivateFieldSet || function(receiver, state, value, kind, f) {
		if (kind === "m") throw new TypeError("Private method is not writable");
		if (kind === "a" && !f) throw new TypeError("Private accessor was defined without a setter");
		if (typeof state === "function" ? receiver !== state || !f : !state.has(receiver)) throw new TypeError("Cannot write private member to an object whose class did not declare it");
		return kind === "a" ? f.call(receiver, value) : f ? f.value = value : state.set(receiver, value), value;
	};
	var __classPrivateFieldGet = this$2 && this$2.__classPrivateFieldGet || function(receiver, state, kind, f) {
		if (kind === "a" && !f) throw new TypeError("Private accessor was defined without a getter");
		if (typeof state === "function" ? receiver !== state || !f : !state.has(receiver)) throw new TypeError("Cannot read private member from an object whose class did not declare it");
		return kind === "m" ? f : kind === "a" ? f.call(receiver) : f ? f.value : state.get(receiver);
	};
	var __importDefault = this$2 && this$2.__importDefault || function(mod) {
		return mod && mod.__esModule ? mod : { "default": mod };
	};
	var _NodeWebAuthn_origin;
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.NodeWebAuthn = exports.BrowserWebAuthn = void 0;
	exports.getWebAuthnProvider = getWebAuthnProvider;
	exports.createCredentialRequest = createCredentialRequest;
	const SoftCredentials_1 = __importDefault(require_SoftCredentials());
	var BrowserWebAuthn = class {
		constructor(origin = "test") {
			this.origin = origin;
		}
		isAvailable() {
			return typeof window !== "undefined" && typeof window.PublicKeyCredential !== "undefined";
		}
		async create(options) {
			if (!this.isAvailable()) throw new Error("WebAuthn is not available in this environment");
			return await navigator.credentials.create({ publicKey: options });
		}
		async get(options) {
			if (!this.isAvailable()) throw new Error("WebAuthn is not available in this environment");
			return await navigator.credentials.get({ publicKey: options });
		}
	};
	exports.BrowserWebAuthn = BrowserWebAuthn;
	var NodeWebAuthn = class {
		constructor(origin = "test") {
			_NodeWebAuthn_origin.set(this, void 0);
			__classPrivateFieldSet(this, _NodeWebAuthn_origin, origin, "f");
		}
		isAvailable() {
			return true;
		}
		async create(options) {
			return await SoftCredentials_1.default.create({ publicKey: options }, __classPrivateFieldGet(this, _NodeWebAuthn_origin, "f"));
		}
		async get(options) {
			return await SoftCredentials_1.default.get({ publicKey: options }, __classPrivateFieldGet(this, _NodeWebAuthn_origin, "f"));
		}
	};
	exports.NodeWebAuthn = NodeWebAuthn;
	_NodeWebAuthn_origin = /* @__PURE__ */ new WeakMap();
	function getWebAuthnProvider(options) {
		if (typeof window !== "undefined") return new BrowserWebAuthn();
		return new NodeWebAuthn(options?.origin);
	}
	function createCredentialRequest(alg, prf = false) {
		return SoftCredentials_1.default.createRequest(alg, prf);
	}
}));
var require_cryptoChannel = /* @__PURE__ */ __commonJSMin(((exports) => {
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.decrypt = exports.encrypt = void 0;
	const crypto_1 = require_crypto();
	const buffer_1 = require_buffer();
	const newNonce = () => (0, crypto_1.randomBytes)(crypto_1.secretbox.nonceLength);
	const encrypt = (buffer, key) => {
		const keyUint8Array = key;
		const nonce = newNonce();
		const box = (0, crypto_1.secretbox)(Uint8Array.from(buffer), nonce, keyUint8Array);
		const fullMessage = new Uint8Array(nonce.length + box.length);
		fullMessage.set(nonce);
		fullMessage.set(box, nonce.length);
		return buffer_1.Buffer.from(fullMessage);
	};
	exports.encrypt = encrypt;
	const decrypt = (messageWithNonce, key) => {
		const keyUint8Array = key;
		const messageWithNonceAsUint8Array = messageWithNonce;
		const nonce = messageWithNonceAsUint8Array.slice(0, crypto_1.secretbox.nonceLength);
		const message = messageWithNonceAsUint8Array.slice(crypto_1.secretbox.nonceLength, messageWithNonce.length);
		const decrypted = crypto_1.secretbox.open(message, nonce, keyUint8Array);
		if (!decrypted) throw new Error("Could not decrypt message");
		return buffer_1.Buffer.from(decrypted);
	};
	exports.decrypt = decrypt;
	const encryptChannel = (channel, key) => {
		const sendHandler = { apply(target, that, args) {
			return target.call(that, (0, exports.encrypt)(args[0], key));
		} };
		const receiveHandler = { async apply(target, that, args) {
			const result = await target.call(that);
			return (0, exports.decrypt)(result, key);
		} };
		channel.send = new Proxy(channel.send, sendHandler);
		channel.receive = new Proxy(channel.receive, receiveHandler);
		return channel;
	};
	const generateKey = () => (0, crypto_1.randomBytes)(32);
	exports.default = {
		decrypt: exports.decrypt,
		encrypt: exports.encrypt,
		encryptChannel,
		generateKey
	};
}));
var require_environment = /* @__PURE__ */ __commonJSMin(((exports) => {
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.isBrowser = exports.isNode = void 0;
	exports.isNode = typeof window === "undefined";
	exports.isBrowser = !exports.isNode;
}));
var require_abstract = /* @__PURE__ */ __commonJSMin(((exports) => {
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.encryptInfo = void 0;
	exports.encryptInfo = {
		ALG: "PBKDF2",
		ITERATIONS: 2e7,
		DERIVED_KEY_TYPE: "AES-GCM",
		DERIVED_KEY_LENGTH: 256,
		HASH: "SHA-256"
	};
}));
var require_pbkdf2_node = /* @__PURE__ */ __commonJSMin(((exports, module, this$1) => {
	var __createBinding = this$1 && this$1.__createBinding || (Object.create ? (function(o, m, k, k2) {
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
	var __setModuleDefault = this$1 && this$1.__setModuleDefault || (Object.create ? (function(o, v) {
		Object.defineProperty(o, "default", {
			enumerable: true,
			value: v
		});
	}) : function(o, v) {
		o["default"] = v;
	});
	var __importStar = this$1 && this$1.__importStar || (function() {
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
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.getKeyMaterial = getKeyMaterial;
	exports.getKey = getKey;
	exports.decrypt = decrypt;
	exports.encrypt = encrypt;
	const crypto = __importStar(__require("crypto"));
	const abstract_1 = require_abstract();
	const buffer_1 = require_buffer();
	const crypto_1 = require_crypto();
	function getKeyMaterial(mnemonic) {
		const key = buffer_1.Buffer.from(mnemonic, "utf-8");
		return Promise.resolve(crypto.createSecretKey(key));
	}
	function getKey(keyMaterial, salt) {
		return new Promise((resolve) => {
			const derivedKey = crypto.pbkdf2Sync(keyMaterial.export(), salt, abstract_1.encryptInfo.ITERATIONS, abstract_1.encryptInfo.DERIVED_KEY_LENGTH / 8, abstract_1.encryptInfo.HASH.replace("-", "").toLowerCase());
			resolve(buffer_1.Buffer.from(derivedKey));
		});
	}
	/**
	* Node-compatible decrypt function
	*/
	async function decrypt(backup, passphrase) {
		if (!backup.encryptInfo) return backup.data;
		try {
			const keyMaterial = await getKeyMaterial(passphrase);
			const salt = buffer_1.Buffer.from(backup.encryptInfo.salt, "base64");
			const iv = buffer_1.Buffer.from(backup.encryptInfo.iv, "base64");
			const key = await getKey(keyMaterial, salt);
			const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
			const tagLength = 16;
			const ciphertext = backup.data.subarray(0, backup.data.length - tagLength);
			const tag = backup.data.subarray(backup.data.length - tagLength);
			decipher.setAuthTag(tag);
			return buffer_1.Buffer.concat([decipher.update(ciphertext), decipher.final()]);
		} catch (error) {
			console.error("Decryption error:", error);
			return null;
		}
	}
	/**
	* Node-compatible encrypt function
	*/
	async function encrypt(mnemonic, plaintext) {
		if (!mnemonic) return;
		const salt = (0, crypto_1.randomBytes)(16);
		const iv = (0, crypto_1.randomBytes)(12);
		const key = await getKey(await getKeyMaterial(mnemonic), salt);
		const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
		const encrypted = buffer_1.Buffer.concat([cipher.update(plaintext), cipher.final()]);
		const tag = cipher.getAuthTag();
		const fullEncrypted = buffer_1.Buffer.concat([encrypted, tag]);
		return {
			version: 1,
			encryptInfo: {
				...abstract_1.encryptInfo,
				iv: iv.toString("base64"),
				salt: salt.toString("base64")
			},
			data: fullEncrypted
		};
	}
}));
var require_node = /* @__PURE__ */ __commonJSMin(((exports) => {
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.NodeCrypto = void 0;
	const pbkdf2_node_1 = require_pbkdf2_node();
	exports.NodeCrypto = {
		webauthn: new (require_webauthn()).NodeWebAuthn(),
		pbkdf2: {
			encrypt: pbkdf2_node_1.encrypt,
			decrypt: pbkdf2_node_1.decrypt
		}
	};
}));
var require_pbkdf2_web = /* @__PURE__ */ __commonJSMin(((exports) => {
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.pinEncryptInfo = void 0;
	exports.getKeyMaterial = getKeyMaterial;
	exports.getKey = getKey;
	exports.decrypt = decrypt;
	exports.encrypt = encrypt;
	const abstract_1 = require_abstract();
	const buffer_1 = require_buffer();
	exports.pinEncryptInfo = {
		ALG: "PBKDF2",
		ITERATIONS: 1e5,
		DERIVED_KEY_TYPE: "AES-GCM",
		DERIVED_KEY_LENGTH: 256,
		HASH: "SHA-256",
		SALT_LENGTH: 16,
		IV_LENGTH: 12
	};
	/**
	* Imports key material from a string
	*/
	function getKeyMaterial(mnemonic) {
		const enc = new TextEncoder();
		return window.crypto.subtle.importKey("raw", enc.encode(mnemonic), abstract_1.encryptInfo.ALG, false, ["deriveBits", "deriveKey"]);
	}
	/**
	* Derives a key from key material and salt
	*/
	function getKey(keyMaterial, salt) {
		return window.crypto.subtle.deriveKey({
			name: abstract_1.encryptInfo.ALG,
			salt,
			iterations: abstract_1.encryptInfo.ITERATIONS,
			hash: abstract_1.encryptInfo.HASH
		}, keyMaterial, {
			name: abstract_1.encryptInfo.DERIVED_KEY_TYPE,
			length: abstract_1.encryptInfo.DERIVED_KEY_LENGTH
		}, true, ["encrypt", "decrypt"]);
	}
	/**
	* Decrypts data using a passphrase
	*/
	async function decrypt(backup, passphrase) {
		if (!backup.encryptInfo) return backup.data;
		try {
			const key = await getKey(await getKeyMaterial(passphrase), buffer_1.Buffer.from(backup.encryptInfo.salt, "base64"));
			const decrypted = await window.crypto.subtle.decrypt({
				name: backup.encryptInfo.DERIVED_KEY_TYPE,
				iv: buffer_1.Buffer.from(backup.encryptInfo.iv, "base64")
			}, key, backup.data);
			return buffer_1.Buffer.from(decrypted);
		} catch (error) {
			console.error(error);
			return null;
		}
	}
	/**
	* Encrypts data using a passphrase
	*/
	async function encrypt(mnemonic, plaintext) {
		if (!mnemonic) return;
		const salt = window.crypto.getRandomValues(/* @__PURE__ */ new Uint8Array(16));
		const iv = window.crypto.getRandomValues(/* @__PURE__ */ new Uint8Array(12));
		const keyMaterial = await getKeyMaterial(mnemonic);
		const key = await window.crypto.subtle.deriveKey({
			name: abstract_1.encryptInfo.ALG,
			salt,
			iterations: abstract_1.encryptInfo.ITERATIONS,
			hash: abstract_1.encryptInfo.HASH
		}, keyMaterial, {
			name: abstract_1.encryptInfo.DERIVED_KEY_TYPE,
			length: abstract_1.encryptInfo.DERIVED_KEY_LENGTH
		}, true, ["encrypt", "decrypt"]);
		const data = await window.crypto.subtle.encrypt({
			name: abstract_1.encryptInfo.DERIVED_KEY_TYPE,
			iv
		}, key, plaintext);
		return {
			version: 1,
			encryptInfo: {
				...abstract_1.encryptInfo,
				iv: buffer_1.Buffer.from(iv).toString("base64"),
				salt: buffer_1.Buffer.from(salt).toString("base64")
			},
			data: buffer_1.Buffer.from(data)
		};
	}
}));
var require_browser = /* @__PURE__ */ __commonJSMin(((exports) => {
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.BrowserCrypto = void 0;
	const pbkdf2_web_1 = require_pbkdf2_web();
	exports.BrowserCrypto = {
		webauthn: new (require_webauthn()).BrowserWebAuthn(),
		pbkdf2: {
			encrypt: pbkdf2_web_1.encrypt,
			decrypt: pbkdf2_web_1.decrypt
		}
	};
}));
var require_platform = /* @__PURE__ */ __commonJSMin(((exports) => {
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.platformCrypto = void 0;
	const environment_1 = require_environment();
	const node_1 = require_node();
	const browser_1 = require_browser();
	exports.platformCrypto = environment_1.isNode ? node_1.NodeCrypto : browser_1.BrowserCrypto;
}));
var require_migration = /* @__PURE__ */ __commonJSMin(((exports) => {
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.migrateVaultysId = migrateVaultysId;
	exports.migrateIdManager = migrateIdManager;
	const msgpack_1 = require_dist_cjs();
	const crypto_1 = require_crypto();
	const IdManager_1 = require_IdManager();
	function migrateVaultysId(oldVid) {
		const data = (0, msgpack_1.decode)(oldVid.slice(1));
		if (data.x?.length === 96) data.x = data.x.slice(0, 32);
		delete data["p"];
		return crypto_1.Buffer.concat([oldVid.slice(0, 1), (0, msgpack_1.encode)(data)]);
	}
	function migrateIdManager(idManager) {
		const s = idManager.store.substore("contacts");
		for (const did of s.list()) {
			const data = s.get(did);
			const contact = (0, IdManager_1.instanciateContact)(data);
			if (contact.did !== did) {
				s.set(contact.did, {
					...contact,
					oldDid: did
				});
				s.delete(did);
			}
		}
		const apps = idManager.store.substore("registrations");
		for (const did of apps.list()) {
			const data = apps.get(did);
			const site = (0, IdManager_1.instanciateApp)(data);
			if (site) {
				if (site.did !== did) {
					apps.set(site.did, {
						...data,
						site: site.did,
						oldDid: did
					});
					apps.delete(did);
				}
			}
		}
		idManager.store.save();
	}
}));
export { require_SoftCredentials as a, require_webauthn as i, require_platform as n, require_pqCrypto as o, require_cryptoChannel as r, require_crypto as s, require_migration as t };
