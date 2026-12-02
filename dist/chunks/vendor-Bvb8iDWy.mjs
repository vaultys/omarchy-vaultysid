import { i as __require, t as __commonJSMin } from "./rolldown-runtime-TCK6c26A.mjs";
import { t as require_bn } from "./vendor-DXmYY8Hi.mjs";
import { a as require_pbkdf2, r as require_hash } from "./vendor-BDpKAhv6.mjs";
import { t as require_blakejs } from "./vendor-DHy2NfAC.mjs";
import { t as require_elliptic } from "./vendor-_N_ldBnz.mjs";
var require_utils = /* @__PURE__ */ __commonJSMin(((exports, module, this$5) => {
	var __createBinding = this$5 && this$5.__createBinding || (Object.create ? (function(o, m, k, k2) {
		if (k2 === void 0) k2 = k;
		Object.defineProperty(o, k2, {
			enumerable: true,
			get: function() {
				return m[k];
			}
		});
	}) : (function(o, m, k, k2) {
		if (k2 === void 0) k2 = k;
		o[k2] = m[k];
	}));
	var __setModuleDefault = this$5 && this$5.__setModuleDefault || (Object.create ? (function(o, v) {
		Object.defineProperty(o, "default", {
			enumerable: true,
			value: v
		});
	}) : function(o, v) {
		o["default"] = v;
	});
	var __importStar = this$5 && this$5.__importStar || function(mod) {
		if (mod && mod.__esModule) return mod;
		var result = {};
		if (mod != null) {
			for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
		}
		__setModuleDefault(result, mod);
		return result;
	};
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.HARDENED_OFFSET = exports.sha512 = exports.hmac512 = exports.hash28 = void 0;
	const buffer_1 = __require("buffer");
	const blakejs_1 = require_blakejs();
	const hashJs = __importStar(require_hash());
	const hash28 = function(data) {
		const hash = blakejs_1.blake2b(data, void 0, 28);
		return buffer_1.Buffer.from(hash);
	};
	exports.hash28 = hash28;
	const hmac512 = function(key, data) {
		const digest = hashJs.hmac(hashJs.sha512, key).update(data).digest();
		return buffer_1.Buffer.from(digest);
	};
	exports.hmac512 = hmac512;
	const sha512 = function(data) {
		const digest = hashJs.sha512().update(data).digest();
		return buffer_1.Buffer.from(digest);
	};
	exports.sha512 = sha512;
	exports.HARDENED_OFFSET = 2147483648;
}));
var require_key = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	const utils = require_elliptic().utils;
	const assert = utils.assert;
	const parseBytes = utils.parseBytes;
	const cachedProperty = utils.cachedProperty;
	function KeyPair(eddsa, params) {
		this.eddsa = eddsa;
		this._secret = parseBytes(params.secret);
		if (eddsa.isPoint(params.pub)) this._pub = params.pub;
		else this._pubBytes = parseBytes(params.pub);
	}
	KeyPair.fromPublic = function fromPublic(eddsa, pub) {
		if (pub instanceof KeyPair) return pub;
		return new KeyPair(eddsa, { pub });
	};
	KeyPair.fromSecret = function fromSecret(eddsa, secret) {
		if (secret instanceof KeyPair) return secret;
		return new KeyPair(eddsa, { secret });
	};
	KeyPair.prototype.secret = function secret() {
		return this._secret.slice(0, 32);
	};
	cachedProperty(KeyPair, "pubBytes", function pubBytes() {
		return this.eddsa.encodePoint(this.pub());
	});
	cachedProperty(KeyPair, "pub", function pub() {
		if (this._pubBytes) return this.eddsa.decodePoint(this._pubBytes);
		return this.eddsa.g.mul(this.kl());
	});
	cachedProperty(KeyPair, "privBytes", function privBytes() {
		return this._secret;
	});
	cachedProperty(KeyPair, "priv", function priv() {
		return this.eddsa.decodeInt(this.privBytes());
	});
	cachedProperty(KeyPair, "kl", function priv() {
		return this.eddsa.decodeInt(this.privBytes().slice(0, 32));
	});
	cachedProperty(KeyPair, "messagePrefix", function messagePrefix() {
		return this._secret.slice(32, 64);
	});
	KeyPair.prototype.sign = function sign(message) {
		assert(this._secret, "KeyPair can only verify");
		return this.eddsa.signExtended(message, this);
	};
	KeyPair.prototype.verify = function verify(message, sig) {
		return this.eddsa.verify(message, sig, this);
	};
	module.exports = KeyPair;
}));
var require_signature = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	/**
	* Copyright 2021 Ashish Prajapati
	*
	* Licensed under the Apache License, Version 2.0 (the "License");
	* you may not use this file except in compliance with the License.
	* You may obtain a copy of the License at
	*
	* http://www.apache.org/licenses/LICENSE-2.0
	*
	* Unless required by applicable law or agreed to in writing, software
	* distributed under the License is distributed on an "AS IS" BASIS,
	* WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
	* See the License for the specific language governing permissions and
	* limitations under the License.
	*
	* *** Includes code to override elliptic.js implementation for ed25519 ***
	*
	* LICENSE
	*
	* This software is licensed under the MIT License.
	*
	* Copyright Fedor Indutny, 2014.
	*
	* Permission is hereby granted, free of charge, to any person obtaining a copy of this software
	* and associated documentation files (the "Software"), to deal in the Software without restriction,
	* including without limitation the rights to use, copy, modify, merge, publish, distribute,
	* sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
	* furnished to do so, subject to the following conditions:
	*
	* The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
	*
	* THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED,
	* INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR
	* PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
	* LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
	* OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
	*
	*/
	const BN = require_bn();
	const utils = require_elliptic().utils;
	const assert = utils.assert;
	const cachedProperty = utils.cachedProperty;
	const parseBytes = utils.parseBytes;
	/**
	* @param {EDDSA} eddsa - eddsa instance
	* @param {Array<Bytes>|Object} sig -
	* @param {Array<Bytes>|Point} [sig.R] - R point as Point or bytes
	* @param {Array<Bytes>|bn} [sig.S] - S scalar as bn or bytes
	* @param {Array<Bytes>} [sig.Rencoded] - R point encoded
	* @param {Array<Bytes>} [sig.Sencoded] - S scalar encoded
	*/
	function Signature(eddsa, sig) {
		this.eddsa = eddsa;
		if (typeof sig !== "object") sig = parseBytes(sig);
		if (Array.isArray(sig)) sig = {
			R: sig.slice(0, eddsa.encodingLength),
			S: sig.slice(eddsa.encodingLength)
		};
		assert(sig.R && sig.S, "Signature without R or S");
		if (eddsa.isPoint(sig.R)) this._R = sig.R;
		if (BN.isBN(sig.S)) this._S = sig.S;
		this._Rencoded = Array.isArray(sig.R) ? sig.R : sig.Rencoded;
		this._Sencoded = Array.isArray(sig.S) ? sig.S : sig.Sencoded;
	}
	cachedProperty(Signature, "S", function S() {
		return this.eddsa.decodeInt(this.Sencoded());
	});
	cachedProperty(Signature, "R", function R() {
		return this.eddsa.decodePoint(this.Rencoded());
	});
	cachedProperty(Signature, "Rencoded", function Rencoded() {
		return this.eddsa.encodePoint(this.R());
	});
	cachedProperty(Signature, "Sencoded", function Sencoded() {
		return this.eddsa.encodeInt(this.S());
	});
	Signature.prototype.toBytes = function toBytes() {
		return this.Rencoded().concat(this.Sencoded());
	};
	Signature.prototype.toHex = function toHex() {
		return utils.encode(this.toBytes(), "hex").toUpperCase();
	};
	module.exports = Signature;
}));
var require_ed25519e = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	/**
	* Copyright 2021 Ashish Prajapati
	*
	* Licensed under the Apache License, Version 2.0 (the "License");
	* you may not use this file except in compliance with the License.
	* You may obtain a copy of the License at
	*
	* http://www.apache.org/licenses/LICENSE-2.0
	*
	* Unless required by applicable law or agreed to in writing, software
	* distributed under the License is distributed on an "AS IS" BASIS,
	* WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
	* See the License for the specific language governing permissions and
	* limitations under the License.
	*
	* *** Includes code to override elliptic.js implementation for ed25519 ***
	*
	* LICENSE
	*
	* This software is licensed under the MIT License.
	*
	* Copyright Fedor Indutny, 2014.
	*
	* Permission is hereby granted, free of charge, to any person obtaining a copy of this software
	* and associated documentation files (the "Software"), to deal in the Software without restriction,
	* including without limitation the rights to use, copy, modify, merge, publish, distribute,
	* sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
	* furnished to do so, subject to the following conditions:
	*
	* The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
	*
	* THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED,
	* INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR
	* PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
	* LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
	* OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
	*
	*/
	const hash = require_hash();
	const elliptic = require_elliptic();
	const utils = elliptic.utils;
	const parseBytes = utils.parseBytes;
	const KeyPair = require_key();
	const Signature = require_signature();
	function EDDSA() {
		if (!(this instanceof EDDSA)) return new EDDSA();
		const curve = elliptic.curves.ed25519.curve;
		this.curve = curve;
		this.g = curve.g;
		this.g.precompute(curve.n.bitLength() + 1);
		this.pointClass = curve.point().constructor;
		this.encodingLength = Math.ceil(curve.n.bitLength() / 8);
		this.hash = hash.sha512;
	}
	module.exports = EDDSA;
	/**
	* @param {Array|String} message - message bytes
	* @param {Array|String|KeyPair} secret - secret bytes or a keypair
	* @returns {Signature} - signature
	*/
	EDDSA.prototype.signExtended = function sign(message, secret) {
		message = parseBytes(message);
		const key = this.keyFromSecret(secret);
		const r = this.hashInt(key.messagePrefix(), message);
		const R = this.g.mul(r);
		const Rencoded = this.encodePoint(R);
		const s_ = this.hashInt(Rencoded, key.pubBytes(), message).mul(key.kl());
		const S = r.add(s_).umod(this.curve.n);
		return this.makeSignature({
			R,
			S,
			Rencoded
		});
	};
	/**
	* @param {Array} message - message bytes
	* @param {Array|String|Signature} sig - sig bytes
	* @param {Array|String|Point|KeyPair} pub - public key
	* @returns {Boolean} - true if public key matches sig of message
	*/
	EDDSA.prototype.verify = function verify(message, sig, pub) {
		message = parseBytes(message);
		sig = this.makeSignature(sig);
		const key = this.keyFromPublic(pub);
		const h = this.hashInt(sig.Rencoded(), key.pubBytes(), message);
		const SG = this.g.mul(sig.S());
		return sig.R().add(key.pub().mul(h)).eq(SG);
	};
	EDDSA.prototype.hashInt = function hashInt() {
		const hash = this.hash();
		for (let i = 0; i < arguments.length; i++) hash.update(arguments[i]);
		return utils.intFromLE(hash.digest()).umod(this.curve.n);
	};
	EDDSA.prototype.keyFromPublic = function keyFromPublic(pub) {
		return KeyPair.fromPublic(this, utils.parseBytes(pub));
	};
	EDDSA.prototype.keyFromSecret = function keyFromSecret(secret) {
		return KeyPair.fromSecret(this, utils.parseBytes(secret));
	};
	EDDSA.prototype.makeSignature = function makeSignature(sig) {
		if (sig instanceof Signature) return sig;
		return new Signature(this, sig);
	};
	/**
	* * https://tools.ietf.org/html/draft-josefsson-eddsa-ed25519-03#section-5.2
	*
	* EDDSA defines methods for encoding and decoding points and integers. These are
	* helper convenience methods, that pass along to utility functions implied
	* parameters.
	*
	*/
	EDDSA.prototype.encodePoint = function encodePoint(point) {
		const enc = point.getY().toArray("le", this.encodingLength);
		enc[this.encodingLength - 1] |= point.getX().isOdd() ? 128 : 0;
		return enc;
	};
	EDDSA.prototype.decodePoint = function decodePoint(bytes) {
		bytes = utils.parseBytes(bytes);
		const lastIx = bytes.length - 1;
		const normed = bytes.slice(0, lastIx).concat(bytes[lastIx] & -129);
		const xIsOdd = (bytes[lastIx] & 128) !== 0;
		const y = utils.intFromLE(normed);
		return this.curve.pointFromY(y, xIsOdd);
	};
	EDDSA.prototype.encodeInt = function encodeInt(num) {
		return num.toArray("le", this.encodingLength);
	};
	EDDSA.prototype.decodeInt = function decodeInt(bytes) {
		return utils.intFromLE(bytes);
	};
	EDDSA.prototype.isPoint = function isPoint(val) {
		return val instanceof this.pointClass;
	};
}));
var require_PublicKey = /* @__PURE__ */ __commonJSMin(((exports) => {
	Object.defineProperty(exports, "__esModule", { value: true });
	const utils_1 = require_utils();
	const eddsa = new (require_ed25519e())();
	var PublicKey = class {
		constructor(pubKey) {
			this.pubKey = pubKey;
		}
		toBytes() {
			return this.pubKey;
		}
		hash() {
			return utils_1.hash28(this.pubKey);
		}
		verify(signature, data) {
			return eddsa.keyFromPublic(this.pubKey.toString("hex")).verify(data.toString("hex"), signature.toString("hex"));
		}
	};
	exports.default = PublicKey;
}));
var require_Bip32PublicKey = /* @__PURE__ */ __commonJSMin(((exports, module, this$4) => {
	var __importDefault = this$4 && this$4.__importDefault || function(mod) {
		return mod && mod.__esModule ? mod : { "default": mod };
	};
	Object.defineProperty(exports, "__esModule", { value: true });
	const buffer_1 = __require("buffer");
	const bn_js_1 = __importDefault(require_bn());
	const PublicKey_1 = __importDefault(require_PublicKey());
	const utils_1 = require_utils();
	const eddsa = new (require_ed25519e())();
	exports.default = class Bip32PublicKey {
		constructor(xpub) {
			this.xpub = xpub;
		}
		derive(index) {
			const pk = this.xpub.slice(0, 32);
			const cc = this.xpub.slice(32, 64);
			const data = buffer_1.Buffer.allocUnsafe(37);
			data.writeUInt32LE(index, 33);
			let z;
			let i;
			if (index < utils_1.HARDENED_OFFSET) {
				pk.copy(data, 1);
				data[0] = 2;
				z = utils_1.hmac512(cc, data);
				data[0] = 3;
				i = utils_1.hmac512(cc, data);
			} else throw new Error("can not derive hardened public key");
			const chainCode = i.slice(32, 64);
			const zl = z.slice(0, 32);
			const left = new bn_js_1.default(zl.slice(0, 28), 16, "le").mul(new bn_js_1.default(8));
			const p = eddsa.g.mul(left);
			const point = eddsa.decodePoint(pk.toString("hex")).add(p);
			return new Bip32PublicKey(buffer_1.Buffer.concat([buffer_1.Buffer.from(eddsa.encodePoint(point)), chainCode]));
		}
		toPublicKey() {
			const key = eddsa.keyFromPublic(this.xpub.slice(0, 32));
			return new PublicKey_1.default(buffer_1.Buffer.from(key.pubBytes()));
		}
		toBytes() {
			return this.xpub;
		}
		static fromBytes(xpub) {
			return new Bip32PublicKey(xpub);
		}
	};
}));
var require_PrivateKey = /* @__PURE__ */ __commonJSMin(((exports, module, this$3) => {
	var __importDefault = this$3 && this$3.__importDefault || function(mod) {
		return mod && mod.__esModule ? mod : { "default": mod };
	};
	Object.defineProperty(exports, "__esModule", { value: true });
	const buffer_1 = __require("buffer");
	const utils_1 = require_utils();
	const PublicKey_1 = __importDefault(require_PublicKey());
	const eddsa = new (require_ed25519e())();
	exports.default = class PrivateKey {
		constructor(privKey) {
			this.privKey = privKey;
		}
		static fromSecretKey(secretKey) {
			let extendedSecret = utils_1.sha512(secretKey);
			extendedSecret[0] &= 248;
			extendedSecret[31] &= 63;
			extendedSecret[31] |= 64;
			return new PrivateKey(extendedSecret);
		}
		toBytes() {
			return this.privKey;
		}
		toPublicKey() {
			const keyPair = eddsa.keyFromSecret(this.privKey);
			return new PublicKey_1.default(buffer_1.Buffer.from(keyPair.pubBytes()));
		}
		sign(data) {
			const signature = eddsa.keyFromSecret(this.privKey).sign(data.toString("hex"));
			return buffer_1.Buffer.from(signature.toBytes());
		}
		verify(signature, message) {
			return eddsa.keyFromSecret(this.privKey).verify(message.toString("hex"), signature.toString("hex"));
		}
	};
}));
var require_Bip32PrivateKey = /* @__PURE__ */ __commonJSMin(((exports, module, this$2) => {
	var __importDefault = this$2 && this$2.__importDefault || function(mod) {
		return mod && mod.__esModule ? mod : { "default": mod };
	};
	Object.defineProperty(exports, "__esModule", { value: true });
	const buffer_1 = __require("buffer");
	const bn_js_1 = __importDefault(require_bn());
	const pbkdf2_1 = require_pbkdf2();
	const Bip32PublicKey_1 = __importDefault(require_Bip32PublicKey());
	const PrivateKey_1 = __importDefault(require_PrivateKey());
	const utils_1 = require_utils();
	const eddsa = new (require_ed25519e())();
	exports.default = class Bip32PrivateKey {
		constructor(xprv) {
			this.xprv = xprv;
		}
		static fromEntropy(entropy) {
			return new Promise((resolve, reject) => {
				pbkdf2_1.pbkdf2("", entropy, 4096, 96, "sha512", (err, xprv) => {
					if (err) reject(err);
					xprv[0] &= 248;
					xprv[31] &= 31;
					xprv[31] |= 64;
					resolve(new Bip32PrivateKey(xprv));
				});
			});
		}
		derive(index) {
			const kl = this.xprv.slice(0, 32);
			const kr = this.xprv.slice(32, 64);
			const cc = this.xprv.slice(64, 96);
			let z;
			let i;
			if (index < utils_1.HARDENED_OFFSET) {
				const data = buffer_1.Buffer.allocUnsafe(37);
				data.writeUInt32LE(index, 33);
				const keyPair = eddsa.keyFromSecret(kl.toString("hex"));
				buffer_1.Buffer.from(keyPair.pubBytes()).copy(data, 1);
				data[0] = 2;
				z = utils_1.hmac512(cc, data);
				data[0] = 3;
				i = utils_1.hmac512(cc, data);
			} else {
				const data = buffer_1.Buffer.allocUnsafe(69);
				data.writeUInt32LE(index, 65);
				kl.copy(data, 1);
				kr.copy(data, 33);
				data[0] = 0;
				z = utils_1.hmac512(cc, data);
				data[0] = 1;
				i = utils_1.hmac512(cc, data);
			}
			const chainCode = i.slice(32, 64);
			const zl = z.slice(0, 32);
			const zr = z.slice(32, 64);
			const left = new bn_js_1.default(kl, 16, "le").add(new bn_js_1.default(zl.slice(0, 28), 16, "le").mul(new bn_js_1.default(8))).toArrayLike(buffer_1.Buffer, "le", 32);
			let right = new bn_js_1.default(kr, 16, "le").add(new bn_js_1.default(zr, 16, "le")).toArrayLike(buffer_1.Buffer, "le").slice(0, 32);
			if (right.length !== 32) right = buffer_1.Buffer.from(right.toString("hex").padEnd(32, "0"), "hex");
			const xprv = buffer_1.Buffer.concat([
				left,
				right,
				chainCode
			]);
			return new Bip32PrivateKey(xprv);
		}
		deriveHardened(index) {
			return this.derive(index + utils_1.HARDENED_OFFSET);
		}
		derivePath(path) {
			return path.split("/").reduce((hdkey, indexStr, i) => {
				if (i === 0 && indexStr === "m") return hdkey;
				if (indexStr.slice(-1) === `'`) {
					const index = parseInt(indexStr.slice(0, -1), 10);
					return hdkey.deriveHardened(index);
				}
				const index = parseInt(indexStr, 10);
				return hdkey.derive(index);
			}, this);
		}
		toBip32PublicKey() {
			const keyPair = eddsa.keyFromSecret(this.xprv.slice(0, 32).toString("hex"));
			const vk = buffer_1.Buffer.from(keyPair.pubBytes());
			return new Bip32PublicKey_1.default(buffer_1.Buffer.concat([vk, this.xprv.slice(64, 96)]));
		}
		toBytes() {
			return this.xprv;
		}
		toPrivateKey() {
			const keyPair = eddsa.keyFromSecret(this.xprv.slice(0, 64));
			return new PrivateKey_1.default(buffer_1.Buffer.from(keyPair.privBytes()));
		}
	};
}));
var require_dist = /* @__PURE__ */ __commonJSMin(((exports, module, this$1) => {
	var __importDefault = this$1 && this$1.__importDefault || function(mod) {
		return mod && mod.__esModule ? mod : { "default": mod };
	};
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.PrivateKey = exports.PublicKey = exports.Bip32PublicKey = exports.Bip32PrivateKey = void 0;
	var Bip32PrivateKey_1 = require_Bip32PrivateKey();
	Object.defineProperty(exports, "Bip32PrivateKey", {
		enumerable: true,
		get: function() {
			return __importDefault(Bip32PrivateKey_1).default;
		}
	});
	var Bip32PublicKey_1 = require_Bip32PublicKey();
	Object.defineProperty(exports, "Bip32PublicKey", {
		enumerable: true,
		get: function() {
			return __importDefault(Bip32PublicKey_1).default;
		}
	});
	var PublicKey_1 = require_PublicKey();
	Object.defineProperty(exports, "PublicKey", {
		enumerable: true,
		get: function() {
			return __importDefault(PublicKey_1).default;
		}
	});
	var PrivateKey_1 = require_PrivateKey();
	Object.defineProperty(exports, "PrivateKey", {
		enumerable: true,
		get: function() {
			return __importDefault(PrivateKey_1).default;
		}
	});
}));
export { require_dist as t };
