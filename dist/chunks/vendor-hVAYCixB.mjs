import { i as __require, t as __commonJSMin } from "./rolldown-runtime-TCK6c26A.mjs";
import { t as require_dist_cjs } from "./vendor-m9dAjZ7B.mjs";
import { n as require_sha2, t as require_hmac } from "./vendor-DT7oUrxM.mjs";
import { w as require_lodash_chunk } from "./vendor-BDpKAhv6.mjs";
import { o as require_nacl_fast } from "./vendor-CONma5yo.mjs";
import { n as require_pumpify } from "./vendor-B5IgtYfj.mjs";
var require_message_header = /* @__PURE__ */ __commonJSMin(((exports) => {
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.MessageType = void 0;
	const msgpack_1 = require_dist_cjs();
	const sha2_1 = require_sha2();
	var MessageType;
	(function(MessageType) {
		MessageType[MessageType["ENCRYPTION"] = 0] = "ENCRYPTION";
		MessageType[MessageType["ATTACHED_SIGNING"] = 1] = "ATTACHED_SIGNING";
		MessageType[MessageType["DETACHED_SIGNING"] = 2] = "DETACHED_SIGNING";
		MessageType[MessageType["SIGNCRYPTION"] = 3] = "SIGNCRYPTION";
	})(MessageType || (exports.MessageType = MessageType = {}));
	var Header = class {
		static decode1(encoded, unwrapped = false) {
			const data = unwrapped ? encoded : (0, msgpack_1.decode)(encoded);
			const header_hash = sha2_1.sha512.create().update(data).digest();
			const inner = (0, msgpack_1.decode)(data);
			if (!(inner instanceof Array) || inner.length < 3) throw new Error("Invalid data");
			const [format_name, version, mode] = inner;
			if (format_name !== "saltpack") throw new Error("Invalid data");
			if (!(version instanceof Array) || version.length !== 2) throw new Error("Invalid data");
			if (version[0] !== 2) throw new Error("Unsupported version");
			if (version[1] !== 0) throw new Error("Unsupported version");
			if (typeof mode !== "number") throw new Error("Invalid data");
			return [header_hash, inner];
		}
	};
	exports.default = Header;
}));
var require_util = /* @__PURE__ */ __commonJSMin(((exports) => {
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.isBufferOrUint8Array = isBufferOrUint8Array;
	exports.chunkBuffer = chunkBuffer;
	exports.chunkString = chunkString;
	function isBufferOrUint8Array(buffer) {
		return buffer instanceof Buffer || buffer instanceof Uint8Array;
	}
	function chunkBuffer(_buffer, length) {
		if (_buffer === void 0) return _buffer;
		let buffer = _buffer instanceof Buffer ? _buffer : Buffer.from(_buffer);
		const result = [];
		while (buffer.length > length) {
			const chunk = buffer.slice(0, length);
			buffer = buffer.slice(length);
			result.push(chunk);
		}
		if (buffer.length) result.push(buffer);
		return result;
	}
	function chunkString(string, length) {
		const result = [];
		while (string.length > length) {
			const chunk = string.substr(0, length);
			string = string.substr(length);
			result.push(chunk);
		}
		if (string.length) result.push(string);
		return result;
	}
}));
var require_armor = /* @__PURE__ */ __commonJSMin(((exports, module, this$8) => {
	var __importDefault = this$8 && this$8.__importDefault || function(mod) {
		return mod && mod.__esModule ? mod : { "default": mod };
	};
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.DearmorStream = exports.ArmorStream = exports.MessageType = exports.debug = void 0;
	exports.armor = armor;
	exports.dearmor = dearmor;
	exports.encodeBlock = encodeBlock;
	exports.decodeBlock = decodeBlock;
	exports.efficientCharsSizes = efficientCharsSizes;
	const message_header_1 = require_message_header();
	const util_1 = require_util();
	const stream_1 = __require("stream");
	const lodash_chunk_1 = __importDefault(require_lodash_chunk());
	exports.debug = false;
	/** The Base62 alphabet */
	const BASE62_ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
	const HEADER_REGEX = /^[>\n\r\t ]*BEGIN[>\n\r\t ]+(([a-zA-Z0-9]+)[>\n\r\t ]+)?SALTPACK[>\n\r\t ]+(MESSAGE|ENCRYPTED[>\n\r\t ]+MESSAGE|SIGNED[>\n\r\t ]+MESSAGE|DETACHED[>\n\r\t ]+SIGNATURE)[>\n\r\t ]*$/;
	const FOOTER_REGEX = /^[>\n\r\t ]*END[>\n\r\t ]+(([a-zA-Z0-9]+)[>\n\r\t ]+)?SALTPACK[>\n\r\t ]+(MESSAGE|ENCRYPTED[>\n\r\t ]+MESSAGE|SIGNED[>\n\r\t ]+MESSAGE|DETACHED[>\n\r\t ]+SIGNATURE)[>\n\r\t ]*$/;
	var MessageType;
	(function(MessageType) {
		MessageType["ENCRYPTED_MESSAGE"] = "ENCRYPTED MESSAGE";
		MessageType["SIGNED_MESSAGE"] = "SIGNED MESSAGE";
		MessageType["DETACHED_SIGNATURE"] = "DETACHED SIGNATURE";
		/** @private */
	})(MessageType || (exports.MessageType = MessageType = {}));
	function modeToStringType(type) {
		switch (type) {
			case message_header_1.MessageType.ENCRYPTION: return MessageType.ENCRYPTED_MESSAGE;
			case message_header_1.MessageType.ATTACHED_SIGNING: return MessageType.SIGNED_MESSAGE;
			case message_header_1.MessageType.DETACHED_SIGNING: return MessageType.DETACHED_SIGNATURE;
			case message_header_1.MessageType.SIGNCRYPTION: return MessageType.ENCRYPTED_MESSAGE;
			default: return "MESSAGE";
		}
	}
	/** The default options used by the armor/dearmor methods. */
	const DEFAULT_OPTIONS = {
		alphabet: BASE62_ALPHABET,
		block_size: 32,
		char_block_size: 43,
		raw: false,
		shift: false,
		message_type: "MESSAGE",
		app_name: null
	};
	/** Return the index of the specified +char+ in +alphabet+, raising an appropriate error if it is not found. */
	function getCharIndex(alphabet, char) {
		const rval = alphabet.indexOf(char);
		if (rval === -1) throw new Error("Could not find " + char + " in alphabet " + alphabet);
		return rval;
	}
	/** Return the minimum number of characters needed to encode +bytes_size+ bytes using the given +alphabet+. */
	function characterBlockSize(alphabet_size, bytes_size) {
		return Math.ceil(8 * bytes_size / Math.log2(alphabet_size));
	}
	/** Return the maximum number of bytes needed to encode +chars_size+ characters using the given +alphabet+. */
	function maxBytesSize(alphabet_size, chars_size) {
		return Math.floor(Math.log2(alphabet_size) / 8 * chars_size);
	}
	/**
	* Return the number of bits left over after using an alphabet of the specified +alphabet_size+ to encode a
	* payload of +bytes_size+ with +chars_size+ characters.
	*/
	function extraBits(alphabet_size, chars_size, bytes_size) {
		return Math.floor(Math.log2(alphabet_size) * chars_size) - 8 * bytes_size;
	}
	function armor(input, _options) {
		const options = Object.assign({}, DEFAULT_OPTIONS, _options);
		if (typeof options.message_type === "number") options.message_type = modeToStringType(options.message_type);
		const chunks = (0, util_1.chunkBuffer)(input, options.block_size);
		let output = "";
		for (const chunk of chunks) output += encodeBlock(chunk, options.alphabet, options.shift);
		if (options.raw) return (0, util_1.chunkString)(output, 43).join(" ");
		const word_chunks = (0, util_1.chunkString)(output, 15);
		const joined = (0, lodash_chunk_1.default)(word_chunks, 200).map((words) => words.join(" ")).join("\n");
		const app = options.app_name ? " " + options.app_name : "";
		const header = "BEGIN" + app + " SALTPACK " + options.message_type + ". ";
		const footer = ". END" + app + " SALTPACK " + options.message_type + ".";
		return header + joined + footer;
	}
	var ArmorStream = class extends stream_1.Transform {
		constructor(options) {
			super();
			this.in_buffer = Buffer.alloc(0);
			this.out_buffer = "";
			this.words = 0;
			this.i = 0;
			this.armor_options = Object.assign({}, DEFAULT_OPTIONS, options);
			if (typeof this.armor_options.message_type === "number") this.armor_options.message_type = modeToStringType(this.armor_options.message_type);
			const app = this.armor_options.app_name ? " " + this.armor_options.app_name : "";
			this.armor_header = "BEGIN" + app + " SALTPACK " + this.armor_options.message_type + ". ";
			this.armor_footer = ". END" + app + " SALTPACK " + this.armor_options.message_type + ".";
			if (!this.armor_options.raw) this.push(this.armor_header);
		}
		_transform(data, encoding, callback) {
			if (exports.debug) console.log("Processing chunk #%d: %O", this.i++, data);
			this.in_buffer = Buffer.concat([this.in_buffer, data]);
			while (this.in_buffer.length > this.armor_options.block_size) {
				const block = this.in_buffer.slice(0, this.armor_options.block_size);
				this.in_buffer = this.in_buffer.slice(this.armor_options.block_size);
				this.out_buffer += encodeBlock(block, this.armor_options.alphabet, this.armor_options.shift);
			}
			if (this.armor_options.raw) while (this.out_buffer.length > 43) {
				this.push(this.out_buffer.substr(0, 43) + " ");
				this.out_buffer = this.out_buffer.substr(43);
			}
			else while (this.out_buffer.length > 15) {
				const word = this.out_buffer.substr(0, 15);
				this.out_buffer = this.out_buffer.substr(15);
				this.words++;
				if (this.words >= 200) {
					this.push(word + "\n");
					this.words = 0;
				} else this.push(word + " ");
			}
			callback();
		}
		_flush(callback) {
			if (this.in_buffer.length > 0) {
				this.out_buffer += encodeBlock(this.in_buffer, this.armor_options.alphabet, this.armor_options.shift);
				this.in_buffer = Buffer.alloc(0);
			}
			if (this.armor_options.raw) while (this.out_buffer.length > 43) {
				this.push(this.out_buffer.substr(0, 43) + " ");
				this.out_buffer = this.out_buffer.substr(43);
			}
			else while (this.out_buffer.length > 15) {
				const word = this.out_buffer.substr(0, 15);
				this.out_buffer = this.out_buffer.substr(15);
				this.words++;
				if (this.words >= 200) {
					this.push(word + "\n");
					this.words = 0;
				} else this.push(word + " ");
			}
			this.push(this.out_buffer);
			if (!this.armor_options.raw) this.push(this.armor_footer);
			callback();
		}
	};
	exports.ArmorStream = ArmorStream;
	function dearmor(input, _options) {
		var _a;
		const options = Object.assign({}, DEFAULT_OPTIONS, _options);
		let header, header_info = null, footer, remaining = null, match;
		if (!options.raw) {
			[header, input, footer, remaining] = input.split(".", 4);
			remaining = Buffer.from(remaining);
			if (!(match = header.match(HEADER_REGEX))) throw new Error("Invalid header");
			header_info = {
				message_type: match[3],
				app_name: (_a = match[2]) !== null && _a !== void 0 ? _a : null
			};
			if (!(match = footer.match(FOOTER_REGEX))) throw new Error("Invalid footer");
			if (header_info.message_type !== match[3] || header_info.app_name != match[2]) throw new Error("Footer doesn't match header");
		}
		input = input.replace(/[>\n\r\t ]/g, "");
		const output_chunks = (0, util_1.chunkString)(input, options.char_block_size).map((chunk) => decodeBlock(chunk, options.alphabet, options.shift));
		const output = Buffer.concat(output_chunks);
		return Object.assign(output, {
			remaining,
			header_info
		});
	}
	var DearmorStream = class extends stream_1.Transform {
		get header() {
			if (this.armor_options.raw) throw new Error("Header isn't available when decoding raw armored data");
			if (!this.armor_header) throw new Error("Header hasn't been decoded yet");
			return this.armor_header;
		}
		get footer() {
			if (this.armor_options.raw) throw new Error("Footer isn't available when decoding raw armored data");
			if (!this.armor_footer) throw new Error("Footer hasn't been decoded yet");
			return this.armor_footer;
		}
		get info() {
			if (this.armor_options.raw) throw new Error("Header isn't available when decoding raw armored data");
			if (!this.armor_header_info) throw new Error("Header hasn't been decoded yet");
			return this.armor_header_info;
		}
		constructor(options) {
			super();
			this.in_buffer = Buffer.alloc(0);
			this.out_buffer = "";
			this.armor_header_info = null;
			this.armor_header = null;
			this.armor_footer = null;
			this.words = 0;
			this.i = 0;
			this.armor_options = Object.assign({}, DEFAULT_OPTIONS, options);
		}
		_transform(data, encoding, callback) {
			var _a;
			if (exports.debug) console.log("Processing chunk #%d: %O", this.i++, data);
			if (!this.armor_options.raw && this.armor_header === null) {
				this.in_buffer = Buffer.concat([this.in_buffer, data]);
				const index = this.in_buffer.indexOf(".");
				if (index === -1) return callback();
				this.armor_header = this.in_buffer.slice(0, index).toString();
				data = this.in_buffer.slice(index + 1);
				const header_match = this.armor_header.match(HEADER_REGEX);
				if (!header_match) {
					const err = /* @__PURE__ */ new Error("Invalid header");
					callback(err);
					throw err;
				}
				this.armor_header_info = {
					message_type: header_match[3],
					app_name: (_a = header_match[2]) !== null && _a !== void 0 ? _a : null
				};
				if (exports.debug) console.log("Read header: %s", this.armor_header);
			}
			if (!this.armor_options.raw && this.armor_footer !== null) {
				this.armor_footer += data.toString();
				const remaining_index = this.armor_footer.indexOf(".");
				if (remaining_index !== -1) {
					this.armor_footer = this.armor_footer.substr(0, remaining_index);
					return callback();
				}
			}
			if (!this.armor_options.raw && this.armor_footer === null) {
				const index = data.indexOf(".");
				if (index !== -1) {
					this.armor_footer = data.slice(index + 1).toString();
					data = data.slice(0, index);
					this.out_buffer = data.toString().replace(/[>\n\r\t ]/g, "");
					const remaining_index = this.armor_footer.indexOf(".");
					if (remaining_index !== -1) {
						this.armor_footer = this.armor_footer.substr(0, remaining_index);
						return callback();
					}
					return callback();
				}
			}
			if (this.armor_options.raw || this.armor_footer === null) {
				this.out_buffer += data.toString().replace(/[>\n\r\t ]/g, "");
				while (this.out_buffer.length > this.armor_options.char_block_size) {
					const block = this.out_buffer.substr(0, this.armor_options.char_block_size);
					this.out_buffer = this.out_buffer.substr(this.armor_options.char_block_size);
					this.push(decodeBlock(block, this.armor_options.alphabet, this.armor_options.shift));
				}
			}
			callback();
		}
		_flush(callback) {
			var _a;
			while (this.out_buffer.length > this.armor_options.char_block_size) {
				const block = this.out_buffer.substr(0, this.armor_options.char_block_size);
				this.out_buffer = this.out_buffer.substr(this.armor_options.char_block_size);
				this.push(decodeBlock(block, this.armor_options.alphabet, this.armor_options.shift));
			}
			if (this.out_buffer.length > 0) {
				this.push(decodeBlock(this.out_buffer, this.armor_options.alphabet, this.armor_options.shift));
				this.out_buffer = "";
			}
			if (!this.armor_options.raw && this.armor_footer === null) {
				const err = /* @__PURE__ */ new Error("Input stream doesn't contain a valid header and footer");
				callback(err);
				throw err;
			}
			if (!this.armor_options.raw) {
				const footer_match = (_a = this.armor_footer) === null || _a === void 0 ? void 0 : _a.match(FOOTER_REGEX);
				if (!footer_match) throw new Error("Invalid footer");
				if (this.armor_header_info.message_type !== footer_match[3] || this.armor_header_info.app_name != footer_match[2]) throw new Error("Footer doesn't match header");
				if (exports.debug) console.log("Read footer: %s", this.armor_footer);
			}
			callback();
		}
	};
	exports.DearmorStream = DearmorStream;
	/**
	* Encode a single block of ascii-armored output from +bytes_block+ using the specified +alphabet+ and +shift+.
	*/
	function encodeBlock(bytes_block, alphabet = BASE62_ALPHABET, shift = false) {
		const block_size = characterBlockSize(alphabet.length, bytes_block.length);
		const extra = extraBits(alphabet.length, block_size, bytes_block.length);
		let bytes_int = BigInt("0x" + bytes_block.toString("hex"));
		if (shift) bytes_int <<= BigInt(extra);
		const alphabet_size = BigInt(alphabet.length);
		const places = [];
		for (let i = 0; i < block_size; i++) {
			const rem = parseInt((bytes_int % alphabet_size).toString());
			places.unshift(rem);
			bytes_int = bytes_int / alphabet_size;
		}
		return places.map((i) => alphabet[i]).join("");
	}
	/**
	* Decode the specified ascii-armored +chars_block+ using the specified +alphabet+ and +shift+.
	*/
	function decodeBlock(chars_block, alphabet = BASE62_ALPHABET, shift = false) {
		const bytes_size = maxBytesSize(alphabet.length, chars_block.length);
		const expected_block_size = characterBlockSize(alphabet.length, bytes_size);
		if (chars_block.length !== expected_block_size) throw new TypeError("Illegal block size " + chars_block.length + ", expected " + expected_block_size);
		const extra = extraBits(alphabet.length, chars_block.length, bytes_size);
		let bytes_int = BigInt(getCharIndex(alphabet, chars_block[0]));
		for (let i = 1; i < chars_block.length; i++) {
			bytes_int = bytes_int * BigInt(alphabet.length);
			bytes_int = bytes_int + BigInt(getCharIndex(alphabet, chars_block[i]));
		}
		if (shift) bytes_int >>= BigInt(extra);
		return Buffer.from(bytes_int.toString(16).padStart(bytes_size * 2, "0").slice(0, bytes_size * 2), "hex");
	}
	function efficientCharsSizes(alphabet_size, chars_size_upper_bound = 50) {
		const out = [];
		let max_efficiency = 0;
		for (let chars_size = 1; chars_size < chars_size_upper_bound; chars_size++) {
			const bytes_size = maxBytesSize(alphabet_size, chars_size);
			const efficiency = bytes_size / chars_size;
			if (efficiency > max_efficiency) {
				out.push([
					chars_size,
					bytes_size,
					efficiency
				]);
				max_efficiency = efficiency;
			}
		}
		return out;
	}
}));
var require_recipient$1 = /* @__PURE__ */ __commonJSMin(((exports) => {
	Object.defineProperty(exports, "__esModule", { value: true });
	const tweetnacl_1 = require_nacl_fast();
	const util_1 = require_util();
	const sha2_1 = require_sha2();
	var EncryptedMessageRecipient = class EncryptedMessageRecipient {
		constructor(public_key, encrypted_payload_key, index, anonymous = false) {
			/** The MAC key for this recipient (this is used to generate the per-payload authenticators for this recipient) */
			this.mac_key = null;
			if (public_key !== null && (!(0, util_1.isBufferOrUint8Array)(public_key) || public_key.length !== 32)) throw new TypeError("recipient_public_key must be a 32 byte Uint8Array");
			if (!(0, util_1.isBufferOrUint8Array)(encrypted_payload_key) || encrypted_payload_key.length !== 48) throw new TypeError("payload_key_box must be a 48 byte Uint8Array");
			if (typeof index !== "bigint") throw new TypeError("index must be a bigint");
			if (typeof anonymous !== "boolean") throw new TypeError("anonymous must be a boolean");
			this.public_key = public_key;
			this.encrypted_payload_key = encrypted_payload_key;
			this.index = index;
			this.recipient_index = EncryptedMessageRecipient.generateRecipientIndex(index);
			this.anonymous = anonymous;
		}
		/** @private */
		setPublicKey(public_key) {
			this.public_key = public_key;
		}
		static create(public_key, ephemeral_private_key, payload_key, index, anonymous = false) {
			if (typeof index === "number") index = BigInt(index);
			const recipient_index = this.generateRecipientIndex(index);
			const encrypted_payload_key = (0, tweetnacl_1.box)(Uint8Array.from(payload_key), Uint8Array.from(recipient_index), Uint8Array.from(public_key), Uint8Array.from(ephemeral_private_key));
			return new this(public_key, encrypted_payload_key, index, anonymous);
		}
		static from(public_key, encrypted_payload_key, index) {
			if (typeof index === "number") index = BigInt(index);
			return new this(public_key, encrypted_payload_key, index, public_key === null);
		}
		static generateRecipientIndex(index) {
			const buffer = Buffer.alloc(8);
			buffer.writeBigUInt64BE(index);
			return Buffer.concat([this.PAYLOAD_KEY_BOX_NONCE_PREFIX_V2, buffer]);
		}
		/**
		* Decrypts the payload key, returns null if wrong recipient.
		*/
		decryptPayloadKey(ephemeral_public_key, recipient_private_key, secret = null) {
			const payload_key = secret ? tweetnacl_1.box.open.after(Uint8Array.from(this.encrypted_payload_key), Uint8Array.from(this.recipient_index), Uint8Array.from(secret)) : tweetnacl_1.box.open(Uint8Array.from(this.encrypted_payload_key), Uint8Array.from(this.recipient_index), Uint8Array.from(ephemeral_public_key), Uint8Array.from(recipient_private_key));
			if (!payload_key) return null;
			return payload_key;
		}
		generateMacKeyForSender(header_hash, ephemeral_private_key, sender_private_key, public_key = null) {
			if (!public_key && this.public_key) public_key = this.public_key;
			if (!public_key) throw new Error("Generating MAC key requires the recipient's public key");
			const index_buffer = Buffer.alloc(8);
			index_buffer.writeBigUInt64BE(this.index);
			const nonce = Buffer.concat([header_hash.slice(0, 16), index_buffer]);
			nonce[15] &= 254;
			const box_1 = (0, tweetnacl_1.box)(Uint8Array.from(Buffer.alloc(32).fill("\0")), Uint8Array.from(nonce), Uint8Array.from(public_key), Uint8Array.from(sender_private_key));
			nonce[15] |= 1;
			const box_2 = (0, tweetnacl_1.box)(Uint8Array.from(Buffer.alloc(32).fill("\0")), Uint8Array.from(nonce), Uint8Array.from(public_key), Uint8Array.from(ephemeral_private_key));
			const mac_key = sha2_1.sha512.create().update(box_1.slice(-32)).update(box_2.slice(-32)).digest().slice(0, 32);
			this.mac_key = mac_key;
			return Buffer.from(mac_key);
		}
		generateMacKeyForRecipient(header_hash, ephemeral_public_key, sender_public_key, private_key) {
			const index_buffer = Buffer.alloc(8);
			index_buffer.writeBigUInt64BE(this.index);
			const nonce = Buffer.concat([header_hash.slice(0, 16), index_buffer]);
			nonce[15] &= 254;
			const box_1 = (0, tweetnacl_1.box)(Uint8Array.from(Buffer.alloc(32).fill("\0")), Uint8Array.from(nonce), Uint8Array.from(sender_public_key), Uint8Array.from(private_key));
			nonce[15] |= 1;
			const box_2 = (0, tweetnacl_1.box)(Uint8Array.from(Buffer.alloc(32).fill("\0")), Uint8Array.from(nonce), Uint8Array.from(ephemeral_public_key), Uint8Array.from(private_key));
			const mac_key = sha2_1.sha512.create().update(box_1.slice(-32)).update(box_2.slice(-32)).digest().slice(0, 32);
			this.mac_key = mac_key;
			return Buffer.from(mac_key);
		}
	};
	EncryptedMessageRecipient.PAYLOAD_KEY_BOX_NONCE_PREFIX_V2 = Buffer.from("saltpack_recipsb");
	exports.default = EncryptedMessageRecipient;
}));
var require_header$2 = /* @__PURE__ */ __commonJSMin(((exports, module, this$7) => {
	var __createBinding = this$7 && this$7.__createBinding || (Object.create ? (function(o, m, k, k2) {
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
	var __setModuleDefault = this$7 && this$7.__setModuleDefault || (Object.create ? (function(o, v) {
		Object.defineProperty(o, "default", {
			enumerable: true,
			value: v
		});
	}) : function(o, v) {
		o["default"] = v;
	});
	var __importStar = this$7 && this$7.__importStar || (function() {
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
	var __importDefault = this$7 && this$7.__importDefault || function(mod) {
		return mod && mod.__esModule ? mod : { "default": mod };
	};
	Object.defineProperty(exports, "__esModule", { value: true });
	const message_header_1 = __importStar(require_message_header());
	const recipient_1 = __importDefault(require_recipient$1());
	const tweetnacl_1 = require_nacl_fast();
	const util_1 = require_util();
	const msgpack_1 = require_dist_cjs();
	const sha2_1 = require_sha2();
	var EncryptedMessageHeader = class EncryptedMessageHeader extends message_header_1.default {
		constructor(public_key, sender_secretbox, recipients) {
			super();
			if (!(0, util_1.isBufferOrUint8Array)(public_key) || public_key.length !== 32) throw new TypeError("public_key must be a 32 byte Uint8Array");
			if (!(0, util_1.isBufferOrUint8Array)(sender_secretbox) || sender_secretbox.length !== 48) throw new TypeError("sender_secretbox must be a 48 byte Uint8Array");
			this.public_key = public_key;
			this.sender_secretbox = sender_secretbox;
			this.recipients = recipients;
		}
		get encoded_data() {
			return Object.defineProperty(this, "encoded_data", { value: this.encode() }).encoded_data;
		}
		/** The MessagePack encoded outer header data */
		get encoded() {
			return this.encoded_data[1];
		}
		/** The SHA512 hash of the MessagePack encoded inner header data */
		get hash() {
			return this.encoded_data[0];
		}
		static create(public_key, payload_key, sender_public_key, recipients) {
			if (!(0, util_1.isBufferOrUint8Array)(sender_public_key) || sender_public_key.length !== 32) throw new TypeError("sender_public_key must be a 32 byte Uint8Array");
			if (!(0, util_1.isBufferOrUint8Array)(payload_key) || payload_key.length !== 32) throw new TypeError("payload_key must be a 32 byte Uint8Array");
			const sender_secretbox = (0, tweetnacl_1.secretbox)(Uint8Array.from(sender_public_key), Uint8Array.from(EncryptedMessageHeader.SENDER_KEY_SECRETBOX_NONCE), Uint8Array.from(payload_key));
			return new this(public_key, sender_secretbox, recipients);
		}
		encode() {
			return EncryptedMessageHeader.encodeHeader(this.public_key, this.sender_secretbox, this.recipients);
		}
		static encodeHeader(public_key, sender, recipients) {
			const data = [
				"saltpack",
				[2, 0],
				message_header_1.MessageType.ENCRYPTION,
				public_key,
				sender,
				recipients.map((recipient) => {
					return [recipient.anonymous ? null : recipient.public_key, recipient.encrypted_payload_key];
				})
			];
			const encoded = (0, msgpack_1.encode)(data);
			return [Buffer.from(sha2_1.sha512.create().update(encoded).digest()), Buffer.from((0, msgpack_1.encode)(encoded))];
		}
		static decode(encoded, unwrapped = false) {
			const [header_hash, data] = super.decode1(encoded, unwrapped);
			if (data[2] !== message_header_1.MessageType.ENCRYPTION) throw new Error("Invalid data");
			const [, , , public_key, sender_secretbox, recipients] = data;
			if (!(recipients instanceof Array)) throw new Error("Invalid data");
			return new this(public_key, sender_secretbox, recipients.map((recipient, index) => {
				if (!(recipient instanceof Array) || recipient.length < 2) throw new TypeError("Invalid data");
				return recipient_1.default.from(recipient[0], recipient[1], index);
			}));
		}
		/**
		* Decrypts and returns the payload key and recipient.
		*/
		decryptPayloadKey(keypair) {
			const shared_secret = tweetnacl_1.box.before(this.public_key, keypair.secretKey);
			for (const recipient of this.recipients) {
				if (recipient.public_key) {
					if (!Buffer.from(recipient.public_key).equals(keypair.publicKey)) continue;
				}
				const payload_key = recipient.decryptPayloadKey(this.public_key, keypair.secretKey, shared_secret);
				if (!payload_key) continue;
				recipient.setPublicKey(keypair.publicKey);
				return [payload_key, recipient];
			}
			throw new Error("keypair is not an intended recipient");
		}
		decryptSender(payload_key) {
			const sender_public_key = tweetnacl_1.secretbox.open(Uint8Array.from(this.sender_secretbox), Uint8Array.from(EncryptedMessageHeader.SENDER_KEY_SECRETBOX_NONCE), Uint8Array.from(payload_key));
			if (!sender_public_key) throw new Error("Failed to decrypt sender public key");
			return sender_public_key;
		}
	};
	EncryptedMessageHeader.SENDER_KEY_SECRETBOX_NONCE = Buffer.from("saltpack_sender_key_sbox");
	exports.default = EncryptedMessageHeader;
}));
var require_payload$2 = /* @__PURE__ */ __commonJSMin(((exports) => {
	Object.defineProperty(exports, "__esModule", { value: true });
	const tweetnacl_1 = require_nacl_fast();
	const msgpack_1 = require_dist_cjs();
	const hmac_1 = require_hmac();
	const sha2_1 = require_sha2();
	var EncryptedMessagePayload = class EncryptedMessagePayload {
		constructor(final, authenticators, payload_secretbox) {
			this.final = final;
			this.authenticators = authenticators;
			this.payload_secretbox = payload_secretbox;
		}
		get encoded_data() {
			return Object.defineProperty(this, "encoded_data", { value: this.encode() }).encoded_data;
		}
		/** The MessagePack encoded payload data */
		get encoded() {
			return this.encoded_data;
		}
		static create(header, payload_key, data, index, final = false) {
			const index_buffer = Buffer.alloc(8);
			index_buffer.writeBigUInt64BE(index);
			const nonce = Buffer.concat([this.PAYLOAD_NONCE_PREFIX, index_buffer]);
			const payload_secretbox = (0, tweetnacl_1.secretbox)(Uint8Array.from(data), Uint8Array.from(nonce), Uint8Array.from(payload_key));
			const authenticator_hash = this.generateAuthenticatorHash(header.hash, payload_secretbox, nonce, final);
			return new this(final, header.recipients.map((recipient, i) => {
				if (!recipient.mac_key) throw new Error("Recipient #" + i + " doesn't have a MAC key set");
				return Buffer.from((0, hmac_1.hmac)(sha2_1.sha512, recipient.mac_key, authenticator_hash).slice(0, 32));
			}), payload_secretbox);
		}
		static generateAuthenticatorHash(header_hash, payload_secretbox, payload_secretbox_nonce, final) {
			return Buffer.from(sha2_1.sha512.create().update(header_hash).update(payload_secretbox_nonce).update(final ? "" : "\0").update(payload_secretbox).digest());
		}
		encode() {
			return EncryptedMessagePayload.encodePayload(this.final, this.authenticators, this.payload_secretbox);
		}
		static encodePayload(final, authenticators, payload_secretbox) {
			const data = [
				final,
				authenticators,
				payload_secretbox
			];
			return Buffer.from((0, msgpack_1.encode)(data));
		}
		static decode(encoded, unpacked = false) {
			const data = unpacked ? encoded : (0, msgpack_1.decode)(encoded);
			if (data.length < 3) throw new Error("Invalid data");
			const [final, authenticators, payload_secretbox] = data;
			return new this(final, authenticators, payload_secretbox);
		}
		decrypt(header, recipient, payload_key, index) {
			if (!recipient.mac_key) throw new Error("Recipient doesn't have a MAC key set");
			const authenticator = this.authenticators[recipient.index];
			const index_buffer = Buffer.alloc(8);
			index_buffer.writeBigUInt64BE(index);
			const nonce = Buffer.concat([EncryptedMessagePayload.PAYLOAD_NONCE_PREFIX, index_buffer]);
			const authenticator_hash = EncryptedMessagePayload.generateAuthenticatorHash(header.hash, this.payload_secretbox, nonce, this.final);
			const our_authenticator = Buffer.from((0, hmac_1.hmac)(sha2_1.sha512, recipient.mac_key, authenticator_hash).slice(0, 32));
			if (!authenticator || !our_authenticator.equals(authenticator)) throw new Error("Invalid authenticator");
			const decrypted = tweetnacl_1.secretbox.open(Uint8Array.from(this.payload_secretbox), Uint8Array.from(nonce), Uint8Array.from(payload_key));
			if (!decrypted) throw new Error("Failed to decrypt data");
			return decrypted;
		}
	};
	EncryptedMessagePayload.PAYLOAD_NONCE_PREFIX = Buffer.from("saltpack_ploadsb");
	exports.default = EncryptedMessagePayload;
}));
var require_encryption = /* @__PURE__ */ __commonJSMin(((exports, module, this$6) => {
	var __awaiter = this$6 && this$6.__awaiter || function(thisArg, _arguments, P, generator) {
		function adopt(value) {
			return value instanceof P ? value : new P(function(resolve) {
				resolve(value);
			});
		}
		return new (P || (P = Promise))(function(resolve, reject) {
			function fulfilled(value) {
				try {
					step(generator.next(value));
				} catch (e) {
					reject(e);
				}
			}
			function rejected(value) {
				try {
					step(generator["throw"](value));
				} catch (e) {
					reject(e);
				}
			}
			function step(result) {
				result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected);
			}
			step((generator = generator.apply(thisArg, _arguments || [])).next());
		});
	};
	var __asyncValues = this$6 && this$6.__asyncValues || function(o) {
		if (!Symbol.asyncIterator) throw new TypeError("Symbol.asyncIterator is not defined.");
		var m = o[Symbol.asyncIterator], i;
		return m ? m.call(o) : (o = typeof __values === "function" ? __values(o) : o[Symbol.iterator](), i = {}, verb("next"), verb("throw"), verb("return"), i[Symbol.asyncIterator] = function() {
			return this;
		}, i);
		function verb(n) {
			i[n] = o[n] && function(v) {
				return new Promise(function(resolve, reject) {
					v = o[n](v), settle(resolve, reject, v.done, v.value);
				});
			};
		}
		function settle(resolve, reject, d, v) {
			Promise.resolve(v).then(function(v) {
				resolve({
					value: v,
					done: d
				});
			}, reject);
		}
	};
	var __importDefault = this$6 && this$6.__importDefault || function(mod) {
		return mod && mod.__esModule ? mod : { "default": mod };
	};
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.DecryptStream = exports.EncryptStream = void 0;
	exports.debugSetKey = debugSetKey;
	exports.debugSetKeypair = debugSetKeypair;
	exports.encrypt = encrypt;
	exports.decrypt = decrypt;
	const header_1 = __importDefault(require_header$2());
	const recipient_1 = __importDefault(require_recipient$1());
	const payload_1 = __importDefault(require_payload$2());
	const util_1 = require_util();
	const stream_1 = __require("stream");
	const tweetnacl_1 = require_nacl_fast();
	const msgpack_1 = require_dist_cjs();
	const CHUNK_LENGTH = 1048576;
	let debug_fix_key = null;
	let debug_fix_keypair = null;
	function debugSetKey(key) {
		debug_fix_key = key;
	}
	function debugSetKeypair(keypair) {
		debug_fix_keypair = keypair;
	}
	function encrypt(data, keypair, recipients_keys) {
		return __awaiter(this, void 0, void 0, function* () {
			const chunks = (0, util_1.chunkBuffer)(data, CHUNK_LENGTH);
			const payload_key = debug_fix_key !== null && debug_fix_key !== void 0 ? debug_fix_key : Buffer.from((0, tweetnacl_1.randomBytes)(32));
			const ephemeral_keypair = debug_fix_keypair !== null && debug_fix_keypair !== void 0 ? debug_fix_keypair : tweetnacl_1.box.keyPair();
			keypair = keypair !== null && keypair !== void 0 ? keypair : ephemeral_keypair;
			const recipients = recipients_keys.map((key, index) => {
				return recipient_1.default.create(key, ephemeral_keypair.secretKey, payload_key, index);
			});
			const header = header_1.default.create(ephemeral_keypair.publicKey, payload_key, keypair.publicKey, recipients);
			for (const recipient of recipients) recipient.generateMacKeyForSender(header.hash, ephemeral_keypair.secretKey, keypair.secretKey);
			const payloads = [];
			for (const i in chunks) {
				const chunk = chunks[i];
				const final = chunks.length === parseInt(i) + 1;
				const payload = payload_1.default.create(header, payload_key, chunk, BigInt(i), final);
				payloads.push(payload);
			}
			return Buffer.concat([header.encoded, Buffer.concat(payloads.map((payload) => payload.encoded))]);
		});
	}
	var EncryptStream = class extends stream_1.Transform {
		constructor(keypair, recipients_keys) {
			super();
			this.in_buffer = Buffer.alloc(0);
			this.payload_index = BigInt(0);
			this.i = 0;
			this.payload_key = debug_fix_key !== null && debug_fix_key !== void 0 ? debug_fix_key : Buffer.from((0, tweetnacl_1.randomBytes)(32));
			this.ephemeral_keypair = debug_fix_keypair !== null && debug_fix_keypair !== void 0 ? debug_fix_keypair : tweetnacl_1.box.keyPair();
			this.keypair = keypair !== null && keypair !== void 0 ? keypair : this.ephemeral_keypair;
			const recipients = recipients_keys.map((key, index) => {
				return recipient_1.default.create(key, this.ephemeral_keypair.secretKey, this.payload_key, index);
			});
			this.header = header_1.default.create(this.ephemeral_keypair.publicKey, this.payload_key, this.keypair.publicKey, recipients);
			this.push(this.header.encoded);
			for (const recipient of recipients) recipient.generateMacKeyForSender(this.header.hash, this.ephemeral_keypair.secretKey, this.keypair.secretKey);
		}
		_transform(data, encoding, callback) {
			this.in_buffer = Buffer.concat([this.in_buffer, data]);
			while (this.in_buffer.length > CHUNK_LENGTH) {
				const chunk = this.in_buffer.slice(0, CHUNK_LENGTH);
				this.in_buffer = this.in_buffer.slice(CHUNK_LENGTH);
				const payload = payload_1.default.create(this.header, this.payload_key, chunk, this.payload_index, false);
				this.push(payload.encoded);
				this.payload_index++;
			}
			callback();
		}
		_flush(callback) {
			while (this.in_buffer.length >= CHUNK_LENGTH) {
				const chunk = this.in_buffer.slice(0, CHUNK_LENGTH);
				this.in_buffer = this.in_buffer.slice(CHUNK_LENGTH);
				const final = !this.in_buffer.length;
				const payload = payload_1.default.create(this.header, this.payload_key, chunk, this.payload_index, final);
				this.push(payload.encoded);
				this.payload_index++;
			}
			if (this.in_buffer.length) {
				const chunk = this.in_buffer;
				this.in_buffer = Buffer.alloc(0);
				const final = !this.in_buffer.length;
				const payload = payload_1.default.create(this.header, this.payload_key, chunk, this.payload_index, final);
				this.push(payload.encoded);
				this.payload_index++;
			}
			callback();
		}
	};
	exports.EncryptStream = EncryptStream;
	function decrypt(encrypted, keypair, sender) {
		return __awaiter(this, void 0, void 0, function* () {
			var _a, e_1, _b, _c;
			const stream = new stream_1.Readable();
			stream.push(encrypted);
			stream.push(null);
			const items = [];
			try {
				for (var _d = true, _e = __asyncValues((0, msgpack_1.decodeMultiStream)(stream)), _f; _f = yield _e.next(), _a = _f.done, !_a; _d = true) {
					_c = _f.value;
					_d = false;
					const item = _c;
					items.push(item);
				}
			} catch (e_1_1) {
				e_1 = { error: e_1_1 };
			} finally {
				try {
					if (!_d && !_a && (_b = _e.return)) yield _b.call(_e);
				} finally {
					if (e_1) throw e_1.error;
				}
			}
			const header_data = items.shift();
			const header = header_1.default.decode(header_data, true);
			const [payload_key, recipient] = header.decryptPayloadKey(keypair);
			const sender_public_key = header.decryptSender(payload_key);
			if (sender && !Buffer.from(sender_public_key).equals(sender)) throw new Error("Sender public key doesn't match");
			recipient.generateMacKeyForRecipient(header.hash, header.public_key, sender_public_key, keypair.secretKey);
			let output = Buffer.alloc(0);
			for (const i in items) {
				const message = items[i];
				const payload = payload_1.default.decode(message, true);
				const final = items.length === parseInt(i) + 1;
				if (payload.final && !final) throw new Error("Found payload with invalid final flag, message extended?");
				if (!payload.final && final) throw new Error("Found payload with invalid final flag, message truncated?");
				output = Buffer.concat([output, payload.decrypt(header, recipient, payload_key, BigInt(i))]);
			}
			if (!items.length) throw new Error("No encrypted payloads, message truncated?");
			return Object.assign(output, { sender_public_key });
		});
	}
	var DecryptStream = class extends stream_1.Transform {
		constructor(keypair, sender) {
			super();
			this.keypair = keypair;
			this.decoder = new msgpack_1.Decoder({ extensionCodec: void 0 });
			this.header_data = null;
			this.last_payload = null;
			this.payload_index = BigInt(-1);
			this.i = 0;
			this.sender = sender !== null && sender !== void 0 ? sender : null;
		}
		get header() {
			if (!this.header_data) throw new Error("Header hasn't been decoded yet");
			return this.header_data[0];
		}
		get payload_key() {
			if (!this.header_data) throw new Error("Header hasn't been decoded yet");
			return this.header_data[1];
		}
		get recipient() {
			if (!this.header_data) throw new Error("Header hasn't been decoded yet");
			return this.header_data[2];
		}
		get sender_public_key() {
			if (!this.header_data) throw new Error("Header hasn't been decoded yet");
			return this.header_data[3];
		}
		_transform(data, encoding, callback) {
			this.decoder.appendBuffer(data);
			try {
				let message;
				while (message = this.decoder.doDecodeSync()) {
					const remaining = Buffer.from(this.decoder.bytes).slice(this.decoder.pos);
					this.decoder.setBuffer(remaining);
					this._handleMessage(message);
				}
			} catch (err) {}
			callback();
		}
		_handleMessage(data) {
			if (!this.header_data) {
				const header = header_1.default.decode(data, true);
				const [payload_key, recipient] = header.decryptPayloadKey(this.keypair);
				const sender_public_key = header.decryptSender(payload_key);
				if (this.sender && !Buffer.from(sender_public_key).equals(this.sender)) throw new Error("Sender public key doesn't match");
				recipient.generateMacKeyForRecipient(header.hash, header.public_key, sender_public_key, this.keypair.secretKey);
				this.header_data = [
					header,
					payload_key,
					recipient,
					sender_public_key
				];
			} else {
				this.payload_index++;
				if (this.last_payload) {
					if (this.last_payload.final) throw new Error("Found payload with invalid final flag, message extended?");
					this.push(this.last_payload.decrypt(this.header, this.recipient, this.payload_key, this.payload_index - BigInt(1)));
				}
				const payload = payload_1.default.decode(data, true);
				this.last_payload = payload;
			}
		}
		_flush(callback) {
			try {
				if (this.last_payload) {
					if (!this.last_payload.final) throw new Error("Found payload with invalid final flag, message truncated?");
					this.push(this.last_payload.decrypt(this.header, this.recipient, this.payload_key, this.payload_index));
				}
				if (!this.last_payload) throw new Error("No encrypted payloads, message truncated?");
			} catch (err) {
				return callback(err);
			}
			callback();
		}
	};
	exports.DecryptStream = DecryptStream;
}));
var require_header$1 = /* @__PURE__ */ __commonJSMin(((exports, module, this$5) => {
	var __createBinding = this$5 && this$5.__createBinding || (Object.create ? (function(o, m, k, k2) {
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
	var __setModuleDefault = this$5 && this$5.__setModuleDefault || (Object.create ? (function(o, v) {
		Object.defineProperty(o, "default", {
			enumerable: true,
			value: v
		});
	}) : function(o, v) {
		o["default"] = v;
	});
	var __importStar = this$5 && this$5.__importStar || (function() {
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
	const msgpack_1 = require_dist_cjs();
	const tweetnacl_1 = require_nacl_fast();
	const message_header_1 = __importStar(require_message_header());
	const util_1 = require_util();
	const sha2_1 = require_sha2();
	var SignedMessageHeader = class SignedMessageHeader extends message_header_1.default {
		constructor(public_key, nonce, attached = true) {
			super();
			if (!(0, util_1.isBufferOrUint8Array)(public_key) || public_key.length !== 32) throw new TypeError("public_key must be a 32 byte Uint8Array");
			if (!(0, util_1.isBufferOrUint8Array)(nonce) || nonce.length !== 32) throw new TypeError("nonce must be a 32 byte Uint8Array");
			if (typeof attached !== "boolean") throw new TypeError("attached must be a boolean");
			this.public_key = public_key;
			this.nonce = nonce;
			this.attached = attached;
		}
		get encoded_data() {
			return Object.defineProperty(this, "encoded_data", { value: this.encode() }).encoded_data;
		}
		/** The MessagePack encoded outer header data */
		get encoded() {
			return this.encoded_data[1];
		}
		/** The SHA512 hash of the MessagePack encoded inner header data */
		get hash() {
			return this.encoded_data[0];
		}
		static create(public_key, attached = true) {
			var _a;
			const nonce = (_a = this.debug_fix_nonce) !== null && _a !== void 0 ? _a : (0, tweetnacl_1.randomBytes)(32);
			return new this(public_key, nonce, attached);
		}
		encode() {
			return SignedMessageHeader.encodeHeader(this.public_key, this.nonce, this.attached);
		}
		static encodeHeader(public_key, nonce, attached) {
			const data = [
				"saltpack",
				[2, 0],
				attached ? message_header_1.MessageType.ATTACHED_SIGNING : message_header_1.MessageType.DETACHED_SIGNING,
				public_key,
				nonce
			];
			const encoded = (0, msgpack_1.encode)(data);
			return [sha2_1.sha512.create().update(encoded).digest(), Buffer.from((0, msgpack_1.encode)(encoded))];
		}
		static decode(encoded, unwrapped = false) {
			const [, data] = super.decode1(encoded, unwrapped);
			if (data[2] !== message_header_1.MessageType.ATTACHED_SIGNING && data[2] !== message_header_1.MessageType.DETACHED_SIGNING) throw new Error("Invalid data");
			const [, , , public_key, nonce] = data;
			return new this(public_key, nonce, data[2] === message_header_1.MessageType.ATTACHED_SIGNING);
		}
		signDetached(data, private_key) {
			if (this.attached) throw new Error("Header attached is true");
			const hash = sha2_1.sha512.create().update(this.hash).update(data).digest();
			const sign_data = Buffer.concat([SignedMessageHeader.DETACHED_SIGNATURE_PREFIX, hash]);
			return Buffer.from(tweetnacl_1.sign.detached(Uint8Array.from(sign_data), Uint8Array.from(private_key)));
		}
		verifyDetached(signature, data, public_key) {
			if (this.attached) throw new Error("Header attached is true");
			const hash = sha2_1.sha512.create().update(this.hash).update(data).digest();
			const sign_data = Buffer.concat([SignedMessageHeader.DETACHED_SIGNATURE_PREFIX, hash]);
			if (!tweetnacl_1.sign.detached.verify(Uint8Array.from(sign_data), Uint8Array.from(signature), Uint8Array.from(public_key))) throw new Error("Invalid signature");
		}
	};
	SignedMessageHeader.DETACHED_SIGNATURE_PREFIX = Buffer.from("saltpack detached signature\0");
	SignedMessageHeader.debug_fix_nonce = process.env.TEST ? Buffer.alloc(32).fill(0) : null;
	exports.default = SignedMessageHeader;
}));
var require_payload$1 = /* @__PURE__ */ __commonJSMin(((exports) => {
	Object.defineProperty(exports, "__esModule", { value: true });
	const msgpack_1 = require_dist_cjs();
	const tweetnacl_1 = require_nacl_fast();
	const sha2_1 = require_sha2();
	var SignedMessagePayload = class SignedMessagePayload {
		constructor(final, signature, data) {
			this.final = final;
			this.signature = signature;
			this.data = data;
		}
		get encoded_data() {
			return Object.defineProperty(this, "encoded_data", { value: this.encode() }).encoded_data;
		}
		/** The MessagePack encoded payload data */
		get encoded() {
			return this.encoded_data;
		}
		static create(header, private_key, data, index, final = false) {
			if (typeof index === "number") index = BigInt(index);
			const sign_data = this.generateSignData(header.hash, index, final, data);
			const signature = tweetnacl_1.sign.detached(Uint8Array.from(sign_data), Uint8Array.from(private_key));
			return new this(final, signature, data);
		}
		static generateSignData(header_hash, index, final, data) {
			const index_buffer = Buffer.alloc(8);
			index_buffer.writeBigUInt64BE(index);
			return Buffer.concat([this.PAYLOAD_SIGNATURE_PREFIX, sha2_1.sha512.create().update(header_hash).update(index_buffer).update(final ? "" : "\0").update(data).digest()]);
		}
		encode() {
			return SignedMessagePayload.encodePayload(this.final, this.signature, this.data);
		}
		static encodePayload(final, signature, payload_chunk) {
			return Buffer.from((0, msgpack_1.encode)([
				final,
				signature,
				payload_chunk
			]));
		}
		static decode(encoded, unpacked = false) {
			const data = unpacked ? encoded : (0, msgpack_1.decode)(encoded);
			if (data.length < 3) throw new Error("Invalid data");
			const [final, signature, payload_chunk] = data;
			return new this(final, signature, payload_chunk);
		}
		verify(header, public_key, index) {
			const sign_data = SignedMessagePayload.generateSignData(header.hash, index, this.final, this.data);
			if (!tweetnacl_1.sign.detached.verify(Uint8Array.from(sign_data), Uint8Array.from(this.signature), Uint8Array.from(public_key))) throw new Error("Invalid signature");
		}
	};
	SignedMessagePayload.PAYLOAD_SIGNATURE_PREFIX = Buffer.from("saltpack attached signature\0");
	exports.default = SignedMessagePayload;
}));
var require_signing = /* @__PURE__ */ __commonJSMin(((exports, module, this$4) => {
	var __awaiter = this$4 && this$4.__awaiter || function(thisArg, _arguments, P, generator) {
		function adopt(value) {
			return value instanceof P ? value : new P(function(resolve) {
				resolve(value);
			});
		}
		return new (P || (P = Promise))(function(resolve, reject) {
			function fulfilled(value) {
				try {
					step(generator.next(value));
				} catch (e) {
					reject(e);
				}
			}
			function rejected(value) {
				try {
					step(generator["throw"](value));
				} catch (e) {
					reject(e);
				}
			}
			function step(result) {
				result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected);
			}
			step((generator = generator.apply(thisArg, _arguments || [])).next());
		});
	};
	var __asyncValues = this$4 && this$4.__asyncValues || function(o) {
		if (!Symbol.asyncIterator) throw new TypeError("Symbol.asyncIterator is not defined.");
		var m = o[Symbol.asyncIterator], i;
		return m ? m.call(o) : (o = typeof __values === "function" ? __values(o) : o[Symbol.iterator](), i = {}, verb("next"), verb("throw"), verb("return"), i[Symbol.asyncIterator] = function() {
			return this;
		}, i);
		function verb(n) {
			i[n] = o[n] && function(v) {
				return new Promise(function(resolve, reject) {
					v = o[n](v), settle(resolve, reject, v.done, v.value);
				});
			};
		}
		function settle(resolve, reject, d, v) {
			Promise.resolve(v).then(function(v) {
				resolve({
					value: v,
					done: d
				});
			}, reject);
		}
	};
	var __importDefault = this$4 && this$4.__importDefault || function(mod) {
		return mod && mod.__esModule ? mod : { "default": mod };
	};
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.VerifyStream = exports.SignStream = exports.CHUNK_LENGTH = void 0;
	exports.sign = sign;
	exports.verify = verify;
	exports.signDetached = signDetached;
	exports.verifyDetached = verifyDetached;
	const header_1 = __importDefault(require_header$1());
	const payload_1 = __importDefault(require_payload$1());
	const util_1 = require_util();
	const stream_1 = __require("stream");
	const msgpack_1 = require_dist_cjs();
	exports.CHUNK_LENGTH = 1048576;
	function sign(data, keypair) {
		const chunks = (0, util_1.chunkBuffer)(data, exports.CHUNK_LENGTH);
		const header = header_1.default.create(keypair.publicKey, true);
		const payloads = [];
		for (const i in chunks) {
			const chunk = chunks[i];
			const final = chunks.length === parseInt(i) + 1;
			const payload = payload_1.default.create(header, keypair.secretKey, chunk, BigInt(i), final);
			payloads.push(payload);
		}
		return Buffer.concat([header.encoded, Buffer.concat(payloads.map((payload) => payload.encoded))]);
	}
	var SignStream = class extends stream_1.Transform {
		constructor(keypair) {
			super();
			this.keypair = keypair;
			this.in_buffer = Buffer.alloc(0);
			this.payload_index = BigInt(0);
			this.header = header_1.default.create(keypair.publicKey, true);
			this.push(this.header.encoded);
		}
		_transform(data, encoding, callback) {
			this.in_buffer = Buffer.concat([this.in_buffer, data]);
			while (this.in_buffer.length > exports.CHUNK_LENGTH) {
				const chunk = this.in_buffer.slice(0, exports.CHUNK_LENGTH);
				this.in_buffer = this.in_buffer.slice(exports.CHUNK_LENGTH);
				const payload = payload_1.default.create(this.header, this.keypair.secretKey, chunk, this.payload_index, false);
				this.push(payload.encoded);
				this.payload_index++;
			}
			callback();
		}
		_flush(callback) {
			while (this.in_buffer.length >= exports.CHUNK_LENGTH) {
				const chunk = this.in_buffer.slice(0, exports.CHUNK_LENGTH);
				this.in_buffer = this.in_buffer.slice(exports.CHUNK_LENGTH);
				const final = !this.in_buffer.length;
				const payload = payload_1.default.create(this.header, this.keypair.secretKey, chunk, this.payload_index, final);
				this.push(payload.encoded);
				this.payload_index++;
			}
			if (this.in_buffer.length) {
				const chunk = this.in_buffer;
				this.in_buffer = Buffer.alloc(0);
				const final = !this.in_buffer.length;
				const payload = payload_1.default.create(this.header, this.keypair.secretKey, chunk, this.payload_index, final);
				this.push(payload.encoded);
				this.payload_index++;
			}
			callback();
		}
	};
	exports.SignStream = SignStream;
	function verify(signed, public_key) {
		return __awaiter(this, void 0, void 0, function* () {
			var _a, e_1, _b, _c;
			const stream = new stream_1.Readable();
			stream.push(signed);
			stream.push(null);
			const items = [];
			try {
				for (var _d = true, _e = __asyncValues((0, msgpack_1.decodeMultiStream)(stream)), _f; _f = yield _e.next(), _a = _f.done, !_a; _d = true) {
					_c = _f.value;
					_d = false;
					const item = _c;
					items.push(item);
				}
			} catch (e_1_1) {
				e_1 = { error: e_1_1 };
			} finally {
				try {
					if (!_d && !_a && (_b = _e.return)) yield _b.call(_e);
				} finally {
					if (e_1) throw e_1.error;
				}
			}
			const header_data = items.shift();
			const header = header_1.default.decode(header_data, true);
			if (public_key && !Buffer.from(header.public_key).equals(public_key)) throw new Error("Sender public key doesn't match");
			let output = Buffer.alloc(0);
			for (const i in items) {
				const message = items[i];
				const final = items.length === parseInt(i) + 1;
				const payload = payload_1.default.decode(message, true);
				payload.verify(header, header.public_key, BigInt(i));
				if (payload.final && !final) throw new Error("Found payload with invalid final flag, message extended?");
				if (!payload.final && final) throw new Error("Found payload with invalid final flag, message truncated?");
				output = Buffer.concat([output, payload.data]);
			}
			if (!items.length) throw new Error("No signed payloads, message truncated?");
			return Object.assign(output, { public_key: new Uint8Array(header.public_key) });
		});
	}
	var VerifyStream = class extends stream_1.Transform {
		constructor(public_key) {
			super();
			this.decoder = new msgpack_1.Decoder();
			this.header_data = null;
			this.last_payload = null;
			this.payload_index = BigInt(-1);
			this.i = 0;
			this._public_key = public_key !== null && public_key !== void 0 ? public_key : null;
		}
		get header() {
			if (!this.header_data) throw new Error("Header hasn't been decoded yet");
			return this.header_data;
		}
		get public_key() {
			return this.header.public_key;
		}
		_transform(data, encoding, callback) {
			this.decoder.appendBuffer(data);
			try {
				let message;
				while (message = this.decoder.doDecodeSync()) {
					const remaining = Buffer.from(this.decoder.bytes).slice(this.decoder.pos);
					this.decoder.setBuffer(remaining);
					this._handleMessage(message);
				}
			} catch (err) {}
			callback();
		}
		_handleMessage(data) {
			if (!this.header_data) {
				const header = header_1.default.decode(data, true);
				if (this._public_key && !Buffer.from(header.public_key).equals(this._public_key)) throw new Error("Sender public key doesn't match");
				this.header_data = header;
				header.public_key = new Uint8Array(header.public_key);
			} else {
				this.payload_index++;
				if (this.last_payload) {
					if (this.last_payload.final) throw new Error("Found payload with invalid final flag, message extended?");
					this.push(this.last_payload.data);
				}
				const payload = payload_1.default.decode(data, true);
				payload.verify(this.header, this.header.public_key, this.payload_index);
				this.last_payload = payload;
			}
		}
		_flush(callback) {
			try {
				if (this.last_payload) {
					if (!this.last_payload.final) throw new Error("Found payload with invalid final flag, message truncated?");
					this.push(this.last_payload.data);
				}
				if (!this.last_payload) throw new Error("No signed payloads, message truncated?");
			} catch (err) {
				return callback(err);
			}
			callback();
		}
	};
	exports.VerifyStream = VerifyStream;
	function signDetached(data, keypair) {
		const header = header_1.default.create(keypair.publicKey, false);
		return Buffer.concat([header.encoded, (0, msgpack_1.encode)(header.signDetached(Buffer.from(data), keypair.secretKey))]);
	}
	function verifyDetached(signature, data, public_key) {
		return __awaiter(this, void 0, void 0, function* () {
			var _a, e_2, _b, _c;
			const stream = new stream_1.Readable();
			stream.push(signature);
			stream.push(null);
			const items = [];
			try {
				for (var _d = true, _e = __asyncValues((0, msgpack_1.decodeMultiStream)(stream)), _f; _f = yield _e.next(), _a = _f.done, !_a; _d = true) {
					_c = _f.value;
					_d = false;
					const item = _c;
					items.push(item);
				}
			} catch (e_2_1) {
				e_2 = { error: e_2_1 };
			} finally {
				try {
					if (!_d && !_a && (_b = _e.return)) yield _b.call(_e);
				} finally {
					if (e_2) throw e_2.error;
				}
			}
			const [header_data, signature_data] = items;
			const header = header_1.default.decode(header_data, true);
			if (public_key && !Buffer.from(header.public_key).equals(public_key)) throw new Error("Sender public key doesn't match");
			header.verifyDetached(signature_data, Buffer.from(data), header.public_key);
			return { public_key: new Uint8Array(header.public_key) };
		});
	}
}));
var require_recipient = /* @__PURE__ */ __commonJSMin(((exports) => {
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.SymmetricKeyRecipient = void 0;
	const tweetnacl_1 = require_nacl_fast();
	const util_1 = require_util();
	const hmac_1 = require_hmac();
	const sha2_1 = require_sha2();
	var SymmetricKeyRecipient = class {
		constructor(recipient_identifier, key) {
			this.recipient_identifier = recipient_identifier;
			this.key = key;
		}
	};
	exports.SymmetricKeyRecipient = SymmetricKeyRecipient;
	var SigncryptedMessageRecipient = class SigncryptedMessageRecipient {
		constructor(recipient_identifier, encrypted_payload_key, index) {
			if (!(0, util_1.isBufferOrUint8Array)(recipient_identifier) || recipient_identifier.length !== 32) throw new TypeError("recipient_identifier must be a 32 byte Uint8Array");
			if (!(0, util_1.isBufferOrUint8Array)(encrypted_payload_key) || encrypted_payload_key.length !== 48) throw new TypeError("payload_key_box must be a 48 byte Uint8Array");
			if (typeof index !== "bigint") throw new TypeError("index must be a bigint");
			this.recipient_identifier = recipient_identifier;
			this.encrypted_payload_key = encrypted_payload_key;
			this.index = index;
			this.recipient_index = SigncryptedMessageRecipient.generateRecipientIndex(index);
		}
		static create(public_key, ephemeral_private_key, payload_key, index) {
			if (typeof index === "number") index = BigInt(index);
			const recipient_index = this.generateRecipientIndex(index);
			const { shared_symmetric_key, recipient_identifier } = this.generateRecipientIdentifierForSender(public_key, ephemeral_private_key, recipient_index);
			const encrypted_payload_key = (0, tweetnacl_1.secretbox)(Uint8Array.from(payload_key), Uint8Array.from(recipient_index), Uint8Array.from(shared_symmetric_key));
			return new this(recipient_identifier, encrypted_payload_key, index);
		}
		static createSymmetric(shared_symmetric_key, recipient_identifier, ephemeral_public_key, payload_key, index) {
			if (typeof index === "number") index = BigInt(index);
			const derived_key = Buffer.from((0, hmac_1.hmac)(sha2_1.sha512, this.HMAC_KEY_SYMMETRIC, Buffer.concat([ephemeral_public_key, shared_symmetric_key])).slice(0, 32));
			const recipient_index = this.generateRecipientIndex(index);
			const encrypted_payload_key = (0, tweetnacl_1.secretbox)(Uint8Array.from(payload_key), Uint8Array.from(recipient_index), Uint8Array.from(derived_key));
			return new this(recipient_identifier, encrypted_payload_key, index);
		}
		static from(recipient_identifier, encrypted_payload_key, index) {
			if (typeof index === "number") index = BigInt(index);
			return new this(recipient_identifier, encrypted_payload_key, index);
		}
		static generateRecipientIndex(index) {
			const buffer = Buffer.alloc(8);
			buffer.writeBigUInt64BE(index);
			return Buffer.concat([this.PAYLOAD_KEY_BOX_NONCE_PREFIX_V2, buffer]);
		}
		/**
		* Decrypts the payload key.
		*/
		decryptPayloadKey(shared_symmetric_key) {
			return tweetnacl_1.secretbox.open(Uint8Array.from(this.encrypted_payload_key), Uint8Array.from(this.recipient_index), Uint8Array.from(shared_symmetric_key));
		}
		static generateRecipientIdentifierForSender(public_key, ephemeral_private_key, recipient_index) {
			const shared_symmetric_key = Buffer.from((0, tweetnacl_1.box)(Uint8Array.from(Buffer.alloc(32).fill("\0")), Uint8Array.from(this.SHARED_KEY_NONCE), Uint8Array.from(public_key), Uint8Array.from(ephemeral_private_key))).slice(-32);
			return {
				shared_symmetric_key,
				recipient_identifier: Buffer.from((0, hmac_1.hmac)(sha2_1.sha512, this.HMAC_KEY, Buffer.concat([shared_symmetric_key, recipient_index])).slice(0, 32))
			};
		}
		static generateRecipientIdentifierForRecipient(ephemeral_public_key, private_key, recipient_index) {
			const shared_symmetric_key = Buffer.from((0, tweetnacl_1.box)(Uint8Array.from(Buffer.alloc(32).fill("\0")), Uint8Array.from(this.SHARED_KEY_NONCE), Uint8Array.from(ephemeral_public_key), Uint8Array.from(private_key))).slice(-32);
			return {
				shared_symmetric_key,
				recipient_identifier: Buffer.from((0, hmac_1.hmac)(sha2_1.sha512, this.HMAC_KEY, Buffer.concat([shared_symmetric_key, recipient_index])).slice(0, 32))
			};
		}
	};
	SigncryptedMessageRecipient.SHARED_KEY_NONCE = Buffer.from("saltpack_derived_sboxkey");
	SigncryptedMessageRecipient.HMAC_KEY = Buffer.from("saltpack signcryption box key identifier");
	SigncryptedMessageRecipient.HMAC_KEY_SYMMETRIC = Buffer.from("saltpack signcryption derived symmetric key");
	SigncryptedMessageRecipient.PAYLOAD_KEY_BOX_NONCE_PREFIX_V2 = Buffer.from("saltpack_recipsb");
	exports.default = SigncryptedMessageRecipient;
}));
var require_header = /* @__PURE__ */ __commonJSMin(((exports, module, this$3) => {
	var __createBinding = this$3 && this$3.__createBinding || (Object.create ? (function(o, m, k, k2) {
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
	var __setModuleDefault = this$3 && this$3.__setModuleDefault || (Object.create ? (function(o, v) {
		Object.defineProperty(o, "default", {
			enumerable: true,
			value: v
		});
	}) : function(o, v) {
		o["default"] = v;
	});
	var __importStar = this$3 && this$3.__importStar || (function() {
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
	var __importDefault = this$3 && this$3.__importDefault || function(mod) {
		return mod && mod.__esModule ? mod : { "default": mod };
	};
	Object.defineProperty(exports, "__esModule", { value: true });
	const message_header_1 = __importStar(require_message_header());
	const recipient_1 = __importDefault(require_recipient());
	const tweetnacl_1 = require_nacl_fast();
	const util_1 = require_util();
	const msgpack_1 = require_dist_cjs();
	const sha2_1 = require_sha2();
	const hmac_1 = require_hmac();
	var SigncryptedMessageHeader = class SigncryptedMessageHeader extends message_header_1.default {
		constructor(public_key, sender_secretbox, recipients) {
			super();
			if (!(0, util_1.isBufferOrUint8Array)(public_key) || public_key.length !== 32) throw new TypeError("public_key must be a 32 byte Uint8Array");
			if (!(0, util_1.isBufferOrUint8Array)(sender_secretbox) || sender_secretbox.length !== 48) throw new TypeError("sender_secretbox must be a 48 byte Uint8Array");
			this.public_key = public_key;
			this.sender_secretbox = sender_secretbox;
			this.recipients = recipients;
		}
		get encoded_data() {
			return Object.defineProperty(this, "encoded_data", { value: this.encode() }).encoded_data;
		}
		/** The MessagePack encoded outer header data */
		get encoded() {
			return this.encoded_data[1];
		}
		/** The SHA512 hash of the MessagePack encoded inner header data */
		get hash() {
			return this.encoded_data[0];
		}
		static create(public_key, payload_key, sender_public_key, recipients) {
			if (sender_public_key !== null && (!(0, util_1.isBufferOrUint8Array)(sender_public_key) || sender_public_key.length !== 32)) throw new TypeError("sender_public_key must be a 32 byte Uint8Array");
			if (!(0, util_1.isBufferOrUint8Array)(payload_key) || payload_key.length !== 32) throw new TypeError("payload_key must be a 32 byte Uint8Array");
			if (!sender_public_key) sender_public_key = Buffer.alloc(32);
			const sender_secretbox = (0, tweetnacl_1.secretbox)(Uint8Array.from(sender_public_key), Uint8Array.from(SigncryptedMessageHeader.SENDER_KEY_SECRETBOX_NONCE), Uint8Array.from(payload_key));
			return new this(public_key, sender_secretbox, recipients);
		}
		encode() {
			return SigncryptedMessageHeader.encodeHeader(this.public_key, this.sender_secretbox, this.recipients);
		}
		static encodeHeader(public_key, sender, recipients) {
			const data = [
				"saltpack",
				[2, 0],
				message_header_1.MessageType.SIGNCRYPTION,
				public_key,
				sender,
				recipients.map((recipient) => {
					return [recipient.recipient_identifier, recipient.encrypted_payload_key];
				})
			];
			const encoded = (0, msgpack_1.encode)(data);
			return [sha2_1.sha512.create().update(encoded).digest(), Buffer.from((0, msgpack_1.encode)(encoded))];
		}
		static decode(encoded, unwrapped = false) {
			const [header_hash, data] = super.decode1(encoded, unwrapped);
			if (data[2] !== message_header_1.MessageType.SIGNCRYPTION) throw new Error("Invalid data");
			const [, , , public_key, sender_secretbox, recipients] = data;
			if (!(recipients instanceof Array)) throw new Error("Invalid data");
			return new this(public_key, sender_secretbox, recipients.map((recipient, index) => {
				if (!(recipient instanceof Array) || recipient.length < 2) throw new TypeError("Invalid data");
				return recipient_1.default.from(recipient[0], recipient[1], index);
			}));
		}
		/**
		* Decrypts and returns the payload key and recipient.
		*/
		decryptPayloadKeyWithCurve25519Keypair(private_key) {
			for (const recipient of this.recipients) {
				const { recipient_identifier, shared_symmetric_key } = recipient_1.default.generateRecipientIdentifierForRecipient(this.public_key, private_key, recipient.recipient_index);
				if (!recipient_identifier.equals(recipient.recipient_identifier)) continue;
				const payload_key = recipient.decryptPayloadKey(shared_symmetric_key);
				if (!payload_key) throw new Error("Invalid shared symmetric key");
				return [payload_key, recipient];
			}
			return null;
		}
		decryptPayloadKeyWithSymmetricKey(shared_symmetric_key, recipient_identifier) {
			const derived_key = (0, hmac_1.hmac)(sha2_1.sha512, recipient_1.default.HMAC_KEY_SYMMETRIC, Buffer.concat([this.public_key, shared_symmetric_key])).slice(0, 32);
			const identifier = recipient_identifier ? Buffer.from(recipient_identifier) : null;
			for (const recipient of this.recipients) {
				if (identifier && !identifier.equals(recipient.recipient_identifier)) continue;
				const payload_key = recipient.decryptPayloadKey(derived_key);
				if (!payload_key) continue;
				return [payload_key, recipient];
			}
			return null;
		}
		decryptSender(payload_key) {
			const sender_public_key = tweetnacl_1.secretbox.open(Uint8Array.from(this.sender_secretbox), Uint8Array.from(SigncryptedMessageHeader.SENDER_KEY_SECRETBOX_NONCE), Uint8Array.from(payload_key));
			if (!sender_public_key) throw new Error("Failed to decrypt sender public key");
			if (Buffer.alloc(32).equals(sender_public_key)) return null;
			return sender_public_key;
		}
	};
	SigncryptedMessageHeader.SENDER_KEY_SECRETBOX_NONCE = Buffer.from("saltpack_sender_key_sbox");
	exports.default = SigncryptedMessageHeader;
}));
var require_payload = /* @__PURE__ */ __commonJSMin(((exports) => {
	Object.defineProperty(exports, "__esModule", { value: true });
	const tweetnacl_1 = require_nacl_fast();
	const msgpack_1 = require_dist_cjs();
	const sha2_1 = require_sha2();
	var SigncryptedMessagePayload = class SigncryptedMessagePayload {
		constructor(payload_secretbox, final) {
			this.payload_secretbox = payload_secretbox;
			this.final = final;
		}
		get encoded_data() {
			return Object.defineProperty(this, "encoded_data", { value: this.encode() }).encoded_data;
		}
		/** The MessagePack encoded payload data */
		get encoded() {
			return this.encoded_data;
		}
		static create(header, payload_key, private_key, data, index, final = false) {
			const nonce = this.generateNonce(header.hash, index, final);
			const signature = private_key ? tweetnacl_1.sign.detached(Uint8Array.from(this.generateSignatureData(header.hash, nonce, final, data)), Uint8Array.from(private_key)) : Buffer.alloc(64);
			const payload_secretbox = Buffer.from((0, tweetnacl_1.secretbox)(Uint8Array.from(Buffer.concat([signature, data])), Uint8Array.from(nonce), Uint8Array.from(payload_key)));
			return new this(payload_secretbox, final);
		}
		static generateNonce(header_hash, index, final) {
			const nonce = Buffer.alloc(24, Buffer.from(header_hash));
			nonce[15] = final ? nonce[15] | 1 : nonce[15] & 254;
			nonce.writeBigUInt64BE(index, 16);
			return nonce;
		}
		static generateSignatureData(header_hash, nonce, final, data) {
			return Buffer.concat([
				Buffer.from("saltpack encrypted signature"),
				Buffer.from([0]),
				header_hash,
				nonce,
				Buffer.from([final ? 1 : 0]),
				sha2_1.sha512.create().update(data).digest()
			]);
		}
		encode() {
			return SigncryptedMessagePayload.encodePayload(this.payload_secretbox, this.final);
		}
		static encodePayload(payload_secretbox, final) {
			const data = [payload_secretbox, final];
			return Buffer.from((0, msgpack_1.encode)(data));
		}
		static decode(encoded, unpacked = false) {
			const data = unpacked ? encoded : (0, msgpack_1.decode)(encoded);
			if (data.length < 2) throw new Error("Invalid data");
			const [payload_secretbox, final] = data;
			return new this(payload_secretbox, final);
		}
		decrypt(header, public_key, payload_key, index) {
			const nonce = SigncryptedMessagePayload.generateNonce(header.hash, index, this.final);
			const signature_data = tweetnacl_1.secretbox.open(Uint8Array.from(this.payload_secretbox), Uint8Array.from(nonce), Uint8Array.from(payload_key));
			if (!signature_data) throw new Error("Failed to decrypt data");
			const data = signature_data.slice(64);
			if (public_key) {
				const signature = signature_data.slice(0, 64);
				const sign_data = SigncryptedMessagePayload.generateSignatureData(header.hash, nonce, this.final, data);
				if (!tweetnacl_1.sign.detached.verify(Uint8Array.from(sign_data), Uint8Array.from(signature), Uint8Array.from(public_key))) throw new Error("Invalid signature");
			}
			return data;
		}
	};
	SigncryptedMessagePayload.PAYLOAD_NONCE_PREFIX = Buffer.from("saltpack_ploadsb");
	exports.default = SigncryptedMessagePayload;
}));
var require_signcryption = /* @__PURE__ */ __commonJSMin(((exports, module, this$2) => {
	var __createBinding = this$2 && this$2.__createBinding || (Object.create ? (function(o, m, k, k2) {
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
	var __setModuleDefault = this$2 && this$2.__setModuleDefault || (Object.create ? (function(o, v) {
		Object.defineProperty(o, "default", {
			enumerable: true,
			value: v
		});
	}) : function(o, v) {
		o["default"] = v;
	});
	var __importStar = this$2 && this$2.__importStar || (function() {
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
	var __awaiter = this$2 && this$2.__awaiter || function(thisArg, _arguments, P, generator) {
		function adopt(value) {
			return value instanceof P ? value : new P(function(resolve) {
				resolve(value);
			});
		}
		return new (P || (P = Promise))(function(resolve, reject) {
			function fulfilled(value) {
				try {
					step(generator.next(value));
				} catch (e) {
					reject(e);
				}
			}
			function rejected(value) {
				try {
					step(generator["throw"](value));
				} catch (e) {
					reject(e);
				}
			}
			function step(result) {
				result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected);
			}
			step((generator = generator.apply(thisArg, _arguments || [])).next());
		});
	};
	var __asyncValues = this$2 && this$2.__asyncValues || function(o) {
		if (!Symbol.asyncIterator) throw new TypeError("Symbol.asyncIterator is not defined.");
		var m = o[Symbol.asyncIterator], i;
		return m ? m.call(o) : (o = typeof __values === "function" ? __values(o) : o[Symbol.iterator](), i = {}, verb("next"), verb("throw"), verb("return"), i[Symbol.asyncIterator] = function() {
			return this;
		}, i);
		function verb(n) {
			i[n] = o[n] && function(v) {
				return new Promise(function(resolve, reject) {
					v = o[n](v), settle(resolve, reject, v.done, v.value);
				});
			};
		}
		function settle(resolve, reject, d, v) {
			Promise.resolve(v).then(function(v) {
				resolve({
					value: v,
					done: d
				});
			}, reject);
		}
	};
	var __importDefault = this$2 && this$2.__importDefault || function(mod) {
		return mod && mod.__esModule ? mod : { "default": mod };
	};
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.DesigncryptStream = exports.SigncryptStream = void 0;
	exports.debugSetKey = debugSetKey;
	exports.debugSetKeypair = debugSetKeypair;
	exports.signcrypt = signcrypt;
	exports.designcrypt = designcrypt;
	const header_1 = __importDefault(require_header());
	const recipient_1 = __importStar(require_recipient());
	const payload_1 = __importDefault(require_payload());
	const util_1 = require_util();
	const stream_1 = __require("stream");
	const tweetnacl_1 = require_nacl_fast();
	const msgpack_1 = require_dist_cjs();
	const CHUNK_LENGTH = 1048576;
	let debug_fix_key = null;
	let debug_fix_keypair = null;
	function debugSetKey(key) {
		debug_fix_key = key;
	}
	function debugSetKeypair(keypair) {
		debug_fix_keypair = keypair;
	}
	function signcrypt(data, keypair, recipients_keys) {
		return __awaiter(this, void 0, void 0, function* () {
			var _a, _b;
			const chunks = (0, util_1.chunkBuffer)(data, CHUNK_LENGTH);
			const payload_key = debug_fix_key !== null && debug_fix_key !== void 0 ? debug_fix_key : (0, tweetnacl_1.randomBytes)(32);
			const ephemeral_keypair = debug_fix_keypair !== null && debug_fix_keypair !== void 0 ? debug_fix_keypair : tweetnacl_1.box.keyPair();
			const recipients = recipients_keys.map((key, index) => key instanceof recipient_1.SymmetricKeyRecipient ? recipient_1.default.createSymmetric(key.key, key.recipient_identifier, ephemeral_keypair.publicKey, payload_key, index) : recipient_1.default.create(key, ephemeral_keypair.secretKey, payload_key, index));
			const header = header_1.default.create(ephemeral_keypair.publicKey, payload_key, (_a = keypair === null || keypair === void 0 ? void 0 : keypair.publicKey) !== null && _a !== void 0 ? _a : null, recipients);
			const payloads = [];
			for (const i in chunks) {
				const chunk = chunks[i];
				const final = chunks.length === parseInt(i) + 1;
				const payload = payload_1.default.create(header, payload_key, (_b = keypair === null || keypair === void 0 ? void 0 : keypair.secretKey) !== null && _b !== void 0 ? _b : null, chunk, BigInt(i), final);
				payloads.push(payload);
			}
			return Buffer.concat([header.encoded, Buffer.concat(payloads.map((payload) => payload.encoded))]);
		});
	}
	var SigncryptStream = class extends stream_1.Transform {
		constructor(keypair, recipients_keys) {
			var _a, _b;
			super();
			this.in_buffer = Buffer.alloc(0);
			this.payload_index = BigInt(0);
			this.i = 0;
			this.payload_key = debug_fix_key !== null && debug_fix_key !== void 0 ? debug_fix_key : Buffer.from((0, tweetnacl_1.randomBytes)(32));
			this.ephemeral_keypair = debug_fix_keypair !== null && debug_fix_keypair !== void 0 ? debug_fix_keypair : tweetnacl_1.box.keyPair();
			this.keypair = keypair;
			const recipients = recipients_keys.map((key, index) => key instanceof recipient_1.SymmetricKeyRecipient ? recipient_1.default.createSymmetric(key.key, key.recipient_identifier, this.ephemeral_keypair.publicKey, this.payload_key, index) : recipient_1.default.create(key, this.ephemeral_keypair.secretKey, this.payload_key, index));
			this.header = header_1.default.create(this.ephemeral_keypair.publicKey, this.payload_key, (_b = (_a = this.keypair) === null || _a === void 0 ? void 0 : _a.publicKey) !== null && _b !== void 0 ? _b : null, recipients);
			this.push(this.header.encoded);
		}
		_transform(data, encoding, callback) {
			var _a, _b;
			this.in_buffer = Buffer.concat([this.in_buffer, data]);
			while (this.in_buffer.length > CHUNK_LENGTH) {
				const chunk = this.in_buffer.slice(0, CHUNK_LENGTH);
				this.in_buffer = this.in_buffer.slice(CHUNK_LENGTH);
				const payload = payload_1.default.create(this.header, this.payload_key, (_b = (_a = this.keypair) === null || _a === void 0 ? void 0 : _a.secretKey) !== null && _b !== void 0 ? _b : null, chunk, this.payload_index, false);
				this.push(payload.encoded);
				this.payload_index++;
			}
			callback();
		}
		_flush(callback) {
			var _a, _b, _c, _d;
			while (this.in_buffer.length >= CHUNK_LENGTH) {
				const chunk = this.in_buffer.slice(0, CHUNK_LENGTH);
				this.in_buffer = this.in_buffer.slice(CHUNK_LENGTH);
				const final = !this.in_buffer.length;
				const payload = payload_1.default.create(this.header, this.payload_key, (_b = (_a = this.keypair) === null || _a === void 0 ? void 0 : _a.secretKey) !== null && _b !== void 0 ? _b : null, chunk, this.payload_index, final);
				this.push(payload.encoded);
				this.payload_index++;
			}
			if (this.in_buffer.length) {
				const chunk = this.in_buffer;
				this.in_buffer = Buffer.alloc(0);
				const final = !this.in_buffer.length;
				const payload = payload_1.default.create(this.header, this.payload_key, (_d = (_c = this.keypair) === null || _c === void 0 ? void 0 : _c.secretKey) !== null && _d !== void 0 ? _d : null, chunk, this.payload_index, final);
				this.push(payload.encoded);
				this.payload_index++;
			}
			callback();
		}
	};
	exports.SigncryptStream = SigncryptStream;
	function designcrypt(signcrypted, recipient_keys, sender) {
		return __awaiter(this, void 0, void 0, function* () {
			var _a, e_1, _b, _c;
			const stream = new stream_1.Readable();
			stream.push(signcrypted);
			stream.push(null);
			const items = [];
			try {
				for (var _d = true, _e = __asyncValues((0, msgpack_1.decodeMultiStream)(stream)), _f; _f = yield _e.next(), _a = _f.done, !_a; _d = true) {
					_c = _f.value;
					_d = false;
					const item = _c;
					items.push(item);
				}
			} catch (e_1_1) {
				e_1 = { error: e_1_1 };
			} finally {
				try {
					if (!_d && !_a && (_b = _e.return)) yield _b.call(_e);
				} finally {
					if (e_1) throw e_1.error;
				}
			}
			const header_data = items.shift();
			const header = header_1.default.decode(header_data, true);
			const payload_key_and_recipient = recipient_keys instanceof recipient_1.SymmetricKeyRecipient ? header.decryptPayloadKeyWithSymmetricKey(recipient_keys.key, recipient_keys.recipient_identifier) : header.decryptPayloadKeyWithCurve25519Keypair(recipient_keys.secretKey);
			if (!payload_key_and_recipient) throw new Error("keypair is not an intended recipient");
			const [payload_key] = payload_key_and_recipient;
			const sender_public_key = header.decryptSender(payload_key);
			if (sender && (!sender_public_key || !Buffer.from(sender_public_key).equals(Buffer.from(sender)))) throw new Error("Sender public key doesn't match");
			let output = Buffer.alloc(0);
			for (const i in items) {
				const message = items[i];
				const payload = payload_1.default.decode(message, true);
				const final = items.length === parseInt(i) + 1;
				if (payload.final && !final) throw new Error("Found payload with invalid final flag, message extended?");
				if (!payload.final && final) throw new Error("Found payload with invalid final flag, message truncated?");
				output = Buffer.concat([output, payload.decrypt(header, sender_public_key, payload_key, BigInt(i))]);
			}
			if (!items.length) throw new Error("No signcrypted payloads, message truncated?");
			return Object.assign(output, { sender_public_key });
		});
	}
	var DesigncryptStream = class extends stream_1.Transform {
		constructor(recipient_keys, sender) {
			super();
			this.recipient_keys = recipient_keys;
			this.decoder = new msgpack_1.Decoder();
			this.header_data = null;
			this.last_payload = null;
			this.payload_index = BigInt(-1);
			this.i = 0;
			this.sender = sender !== null && sender !== void 0 ? sender : null;
		}
		get header() {
			if (!this.header_data) throw new Error("Header hasn't been decoded yet");
			return this.header_data[0];
		}
		get payload_key() {
			if (!this.header_data) throw new Error("Header hasn't been decoded yet");
			return this.header_data[1];
		}
		get recipient() {
			if (!this.header_data) throw new Error("Header hasn't been decoded yet");
			return this.header_data[2];
		}
		get sender_public_key() {
			if (!this.header_data) throw new Error("Header hasn't been decoded yet");
			return this.header_data[3];
		}
		_transform(data, encoding, callback) {
			this.decoder.appendBuffer(data);
			try {
				let message;
				while (message = this.decoder.doDecodeSync()) {
					const remaining = Buffer.from(this.decoder.bytes).slice(this.decoder.pos);
					this.decoder.setBuffer(remaining);
					this._handleMessage(message);
				}
			} catch (err) {}
			callback();
		}
		_handleMessage(data) {
			if (!this.header_data) {
				const header = header_1.default.decode(data, true);
				const payload_key_and_recipient = this.recipient_keys instanceof recipient_1.SymmetricKeyRecipient ? header.decryptPayloadKeyWithSymmetricKey(this.recipient_keys.key, this.recipient_keys.recipient_identifier) : header.decryptPayloadKeyWithCurve25519Keypair(this.recipient_keys.secretKey);
				if (!payload_key_and_recipient) throw new Error("keypair is not an intended recipient");
				const [payload_key, recipient] = payload_key_and_recipient;
				const sender_public_key = header.decryptSender(payload_key);
				if (this.sender && (!sender_public_key || !Buffer.from(sender_public_key).equals(Buffer.from(this.sender)))) throw new Error("Sender public key doesn't match");
				this.header_data = [
					header,
					payload_key,
					recipient,
					sender_public_key
				];
			} else {
				this.payload_index++;
				if (this.last_payload) {
					if (this.last_payload.final) throw new Error("Found payload with invalid final flag, message extended?");
					this.push(this.last_payload.decrypt(this.header, this.sender_public_key, this.payload_key, this.payload_index - BigInt(1)));
				}
				const payload = payload_1.default.decode(data, true);
				this.last_payload = payload;
			}
		}
		_flush(callback) {
			try {
				if (this.last_payload) {
					if (!this.last_payload.final) throw new Error("Found payload with invalid final flag, message truncated?");
					this.push(this.last_payload.decrypt(this.header, this.sender_public_key, this.payload_key, this.payload_index));
				}
				if (!this.last_payload) throw new Error("No signcrypted payloads, message truncated?");
			} catch (err) {
				return callback(err);
			}
			callback();
		}
	};
	exports.DesigncryptStream = DesigncryptStream;
}));
var require_with_armor = /* @__PURE__ */ __commonJSMin(((exports, module, this$1) => {
	var __awaiter = this$1 && this$1.__awaiter || function(thisArg, _arguments, P, generator) {
		function adopt(value) {
			return value instanceof P ? value : new P(function(resolve) {
				resolve(value);
			});
		}
		return new (P || (P = Promise))(function(resolve, reject) {
			function fulfilled(value) {
				try {
					step(generator.next(value));
				} catch (e) {
					reject(e);
				}
			}
			function rejected(value) {
				try {
					step(generator["throw"](value));
				} catch (e) {
					reject(e);
				}
			}
			function step(result) {
				result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected);
			}
			step((generator = generator.apply(thisArg, _arguments || [])).next());
		});
	};
	var __importDefault = this$1 && this$1.__importDefault || function(mod) {
		return mod && mod.__esModule ? mod : { "default": mod };
	};
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.DearmorAndDesigncryptStream = exports.SigncryptAndArmorStream = exports.DearmorAndVerifyStream = exports.SignAndArmorStream = exports.DearmorAndDecryptStream = exports.EncryptAndArmorStream = void 0;
	exports.encryptAndArmor = encryptAndArmor;
	exports.dearmorAndDecrypt = dearmorAndDecrypt;
	exports.signAndArmor = signAndArmor;
	exports.verifyArmored = verifyArmored;
	exports.signDetachedAndArmor = signDetachedAndArmor;
	exports.verifyDetachedArmored = verifyDetachedArmored;
	exports.signcryptAndArmor = signcryptAndArmor;
	exports.dearmorAndDesigncrypt = dearmorAndDesigncrypt;
	const encryption_1 = require_encryption();
	const signing_1 = require_signing();
	const signcryption_1 = require_signcryption();
	const armor_1 = require_armor();
	const pumpify_1 = __importDefault(require_pumpify());
	function encryptAndArmor(data, keypair, recipients_keys) {
		return __awaiter(this, void 0, void 0, function* () {
			const encrypted = yield (0, encryption_1.encrypt)(data, keypair, recipients_keys);
			return (0, armor_1.armor)(encrypted, { message_type: armor_1.MessageType.ENCRYPTED_MESSAGE });
		});
	}
	function dearmorAndDecrypt(encrypted, keypair, sender) {
		return __awaiter(this, void 0, void 0, function* () {
			const dearmored = (0, armor_1.dearmor)(encrypted);
			return Object.assign(yield (0, encryption_1.decrypt)(dearmored, keypair, sender), {
				remaining: dearmored.remaining,
				header_info: dearmored.header_info
			});
		});
	}
	var EncryptAndArmorStream = class extends pumpify_1.default {
		constructor(keypair, recipients_keys, armor_options) {
			const encrypt = new encryption_1.EncryptStream(keypair, recipients_keys);
			const armor = new armor_1.ArmorStream(Object.assign({ message_type: armor_1.MessageType.ENCRYPTED_MESSAGE }, armor_options));
			super(encrypt, armor);
		}
	};
	exports.EncryptAndArmorStream = EncryptAndArmorStream;
	var DearmorAndDecryptStream = class extends pumpify_1.default {
		constructor(keypair, sender, armor_options) {
			const dearmor = new armor_1.DearmorStream(armor_options);
			const decrypt = new encryption_1.DecryptStream(keypair, sender);
			super(dearmor, decrypt);
			this.dearmor = dearmor;
			this.decrypt = decrypt;
		}
		get info() {
			return this.dearmor.info;
		}
		get sender_public_key() {
			return this.decrypt.sender_public_key;
		}
	};
	exports.DearmorAndDecryptStream = DearmorAndDecryptStream;
	function signAndArmor(data, keypair) {
		return __awaiter(this, void 0, void 0, function* () {
			const signed = (0, signing_1.sign)(data, keypair);
			return (0, armor_1.armor)(signed, { message_type: armor_1.MessageType.SIGNED_MESSAGE });
		});
	}
	function verifyArmored(signed, public_key) {
		return __awaiter(this, void 0, void 0, function* () {
			const dearmored = (0, armor_1.dearmor)(signed);
			return Object.assign(yield (0, signing_1.verify)(dearmored, public_key), {
				remaining: dearmored.remaining,
				header_info: dearmored.header_info
			});
		});
	}
	var SignAndArmorStream = class extends pumpify_1.default {
		constructor(keypair, armor_options) {
			const sign = new signing_1.SignStream(keypair);
			const armor = new armor_1.ArmorStream(Object.assign({ message_type: armor_1.MessageType.SIGNED_MESSAGE }, armor_options));
			super(sign, armor);
		}
	};
	exports.SignAndArmorStream = SignAndArmorStream;
	var DearmorAndVerifyStream = class extends pumpify_1.default {
		constructor(public_key, armor_options) {
			const dearmor = new armor_1.DearmorStream(armor_options);
			const verify = new signing_1.VerifyStream(public_key);
			super(dearmor, verify);
			this.dearmor = dearmor;
			this.verify = verify;
		}
		get info() {
			return this.dearmor.info;
		}
		get public_key() {
			return this.verify.public_key;
		}
	};
	exports.DearmorAndVerifyStream = DearmorAndVerifyStream;
	function signDetachedAndArmor(data, keypair) {
		return __awaiter(this, void 0, void 0, function* () {
			const signed = (0, signing_1.signDetached)(data, keypair);
			return (0, armor_1.armor)(signed, { message_type: armor_1.MessageType.DETACHED_SIGNATURE });
		});
	}
	function verifyDetachedArmored(signature, data, public_key) {
		return __awaiter(this, void 0, void 0, function* () {
			const dearmored = (0, armor_1.dearmor)(signature);
			const result = yield (0, signing_1.verifyDetached)(dearmored, data, public_key);
			return {
				remaining: dearmored.remaining,
				header_info: dearmored.header_info,
				public_key: result.public_key
			};
		});
	}
	function signcryptAndArmor(data, keypair, recipients_keys) {
		return __awaiter(this, void 0, void 0, function* () {
			const encrypted = yield (0, signcryption_1.signcrypt)(data, keypair, recipients_keys);
			return (0, armor_1.armor)(encrypted, { message_type: armor_1.MessageType.ENCRYPTED_MESSAGE });
		});
	}
	function dearmorAndDesigncrypt(signcrypted, keypair, sender) {
		return __awaiter(this, void 0, void 0, function* () {
			const dearmored = (0, armor_1.dearmor)(signcrypted);
			return Object.assign(yield (0, signcryption_1.designcrypt)(dearmored, keypair, sender), {
				remaining: dearmored.remaining,
				header_info: dearmored.header_info
			});
		});
	}
	var SigncryptAndArmorStream = class extends pumpify_1.default {
		constructor(keypair, recipients_keys, armor_options) {
			const encrypt = new signcryption_1.SigncryptStream(keypair, recipients_keys);
			const armor = new armor_1.ArmorStream(Object.assign({ message_type: armor_1.MessageType.ENCRYPTED_MESSAGE }, armor_options));
			super(encrypt, armor);
		}
	};
	exports.SigncryptAndArmorStream = SigncryptAndArmorStream;
	var DearmorAndDesigncryptStream = class extends pumpify_1.default {
		constructor(keys, armor_options) {
			const dearmor = new armor_1.DearmorStream(armor_options);
			const decrypt = new signcryption_1.DesigncryptStream(keys);
			super(dearmor, decrypt);
			this.dearmor = dearmor;
			this.decrypt = decrypt;
		}
		get info() {
			return this.dearmor.info;
		}
		get sender_public_key() {
			return this.decrypt.sender_public_key;
		}
	};
	exports.DearmorAndDesigncryptStream = DearmorAndDesigncryptStream;
}));
var require_dist = /* @__PURE__ */ __commonJSMin(((exports) => {
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.DearmorAndDesigncryptStream = exports.SigncryptAndArmorStream = exports.dearmorAndDesigncrypt = exports.signcryptAndArmor = exports.verifyDetachedArmored = exports.signDetachedAndArmor = exports.DearmorAndVerifyStream = exports.SignAndArmorStream = exports.verifyArmored = exports.signAndArmor = exports.DearmorAndDecryptStream = exports.EncryptAndArmorStream = exports.dearmorAndDecrypt = exports.encryptAndArmor = exports.SymmetricKeyRecipient = exports.DesigncryptStream = exports.designcrypt = exports.SigncryptStream = exports.signcrypt = exports.verifyDetached = exports.signDetached = exports.VerifyStream = exports.verify = exports.SignStream = exports.sign = exports.DecryptStream = exports.decrypt = exports.EncryptStream = exports.encrypt = exports.MessageType = exports.DearmorStream = exports.dearmor = exports.ArmorStream = exports.armor = void 0;
	var armor_1 = require_armor();
	Object.defineProperty(exports, "armor", {
		enumerable: true,
		get: function() {
			return armor_1.armor;
		}
	});
	Object.defineProperty(exports, "ArmorStream", {
		enumerable: true,
		get: function() {
			return armor_1.ArmorStream;
		}
	});
	Object.defineProperty(exports, "dearmor", {
		enumerable: true,
		get: function() {
			return armor_1.dearmor;
		}
	});
	Object.defineProperty(exports, "DearmorStream", {
		enumerable: true,
		get: function() {
			return armor_1.DearmorStream;
		}
	});
	var message_header_1 = require_message_header();
	Object.defineProperty(exports, "MessageType", {
		enumerable: true,
		get: function() {
			return message_header_1.MessageType;
		}
	});
	var encryption_1 = require_encryption();
	Object.defineProperty(exports, "encrypt", {
		enumerable: true,
		get: function() {
			return encryption_1.encrypt;
		}
	});
	Object.defineProperty(exports, "EncryptStream", {
		enumerable: true,
		get: function() {
			return encryption_1.EncryptStream;
		}
	});
	Object.defineProperty(exports, "decrypt", {
		enumerable: true,
		get: function() {
			return encryption_1.decrypt;
		}
	});
	Object.defineProperty(exports, "DecryptStream", {
		enumerable: true,
		get: function() {
			return encryption_1.DecryptStream;
		}
	});
	var signing_1 = require_signing();
	Object.defineProperty(exports, "sign", {
		enumerable: true,
		get: function() {
			return signing_1.sign;
		}
	});
	Object.defineProperty(exports, "SignStream", {
		enumerable: true,
		get: function() {
			return signing_1.SignStream;
		}
	});
	Object.defineProperty(exports, "verify", {
		enumerable: true,
		get: function() {
			return signing_1.verify;
		}
	});
	Object.defineProperty(exports, "VerifyStream", {
		enumerable: true,
		get: function() {
			return signing_1.VerifyStream;
		}
	});
	Object.defineProperty(exports, "signDetached", {
		enumerable: true,
		get: function() {
			return signing_1.signDetached;
		}
	});
	Object.defineProperty(exports, "verifyDetached", {
		enumerable: true,
		get: function() {
			return signing_1.verifyDetached;
		}
	});
	var signcryption_1 = require_signcryption();
	Object.defineProperty(exports, "signcrypt", {
		enumerable: true,
		get: function() {
			return signcryption_1.signcrypt;
		}
	});
	Object.defineProperty(exports, "SigncryptStream", {
		enumerable: true,
		get: function() {
			return signcryption_1.SigncryptStream;
		}
	});
	Object.defineProperty(exports, "designcrypt", {
		enumerable: true,
		get: function() {
			return signcryption_1.designcrypt;
		}
	});
	Object.defineProperty(exports, "DesigncryptStream", {
		enumerable: true,
		get: function() {
			return signcryption_1.DesigncryptStream;
		}
	});
	var recipient_1 = require_recipient();
	Object.defineProperty(exports, "SymmetricKeyRecipient", {
		enumerable: true,
		get: function() {
			return recipient_1.SymmetricKeyRecipient;
		}
	});
	var with_armor_1 = require_with_armor();
	Object.defineProperty(exports, "encryptAndArmor", {
		enumerable: true,
		get: function() {
			return with_armor_1.encryptAndArmor;
		}
	});
	Object.defineProperty(exports, "dearmorAndDecrypt", {
		enumerable: true,
		get: function() {
			return with_armor_1.dearmorAndDecrypt;
		}
	});
	Object.defineProperty(exports, "EncryptAndArmorStream", {
		enumerable: true,
		get: function() {
			return with_armor_1.EncryptAndArmorStream;
		}
	});
	Object.defineProperty(exports, "DearmorAndDecryptStream", {
		enumerable: true,
		get: function() {
			return with_armor_1.DearmorAndDecryptStream;
		}
	});
	Object.defineProperty(exports, "signAndArmor", {
		enumerable: true,
		get: function() {
			return with_armor_1.signAndArmor;
		}
	});
	Object.defineProperty(exports, "verifyArmored", {
		enumerable: true,
		get: function() {
			return with_armor_1.verifyArmored;
		}
	});
	Object.defineProperty(exports, "SignAndArmorStream", {
		enumerable: true,
		get: function() {
			return with_armor_1.SignAndArmorStream;
		}
	});
	Object.defineProperty(exports, "DearmorAndVerifyStream", {
		enumerable: true,
		get: function() {
			return with_armor_1.DearmorAndVerifyStream;
		}
	});
	Object.defineProperty(exports, "signDetachedAndArmor", {
		enumerable: true,
		get: function() {
			return with_armor_1.signDetachedAndArmor;
		}
	});
	Object.defineProperty(exports, "verifyDetachedArmored", {
		enumerable: true,
		get: function() {
			return with_armor_1.verifyDetachedArmored;
		}
	});
	Object.defineProperty(exports, "signcryptAndArmor", {
		enumerable: true,
		get: function() {
			return with_armor_1.signcryptAndArmor;
		}
	});
	Object.defineProperty(exports, "dearmorAndDesigncrypt", {
		enumerable: true,
		get: function() {
			return with_armor_1.dearmorAndDesigncrypt;
		}
	});
	Object.defineProperty(exports, "SigncryptAndArmorStream", {
		enumerable: true,
		get: function() {
			return with_armor_1.SigncryptAndArmorStream;
		}
	});
	Object.defineProperty(exports, "DearmorAndDesigncryptStream", {
		enumerable: true,
		get: function() {
			return with_armor_1.DearmorAndDesigncryptStream;
		}
	});
}));
export { require_dist as t };
