import { t as __commonJSMin } from "./rolldown-runtime-TCK6c26A.mjs";
import { n as require_IdManager, r as require_Challenger, t as require_GameOfLifeIcon } from "./vendor-7c0U6aNZ.mjs";
import { a as require_DeprecatedKeyManager, i as require_KeyManager, n as require_MemoryChannel, r as require_VaultysId, t as require_MemoryStorage } from "./vendor-NCxodiWe.mjs";
import { r as require_cryptoChannel, s as require_crypto, t as require_migration } from "./vendor-CgZ8UFid.mjs";
var require_node = /* @__PURE__ */ __commonJSMin(((exports, module, this$1) => {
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
	var __importDefault = this$1 && this$1.__importDefault || function(mod) {
		return mod && mod.__esModule ? mod : { "default": mod };
	};
	Object.defineProperty(exports, "__esModule", { value: true });
	exports.migrateIdManager = exports.migrateVaultysId = exports.DeprecatedKeyManager = exports.CryptoChannel = exports.GameOfLifeIcon = exports.KeyManager = exports.IdManager = exports.LocalStorage = exports.convertWebWritableStreamToNodeWritable = exports.convertWebReadableStreamToNodeReadable = exports.StreamChannel = exports.MemoryStorage = exports.MemoryChannel = exports.Challenger = exports.VaultysId = exports.Buffer = exports.crypto = void 0;
	exports.Challenger = __importDefault(require_Challenger()).default;
	exports.IdManager = __importDefault(require_IdManager()).default;
	exports.KeyManager = __importDefault(require_KeyManager()).default;
	exports.VaultysId = __importDefault(require_VaultysId()).default;
	const MemoryChannel_1 = require_MemoryChannel();
	Object.defineProperty(exports, "MemoryChannel", {
		enumerable: true,
		get: function() {
			return MemoryChannel_1.MemoryChannel;
		}
	});
	Object.defineProperty(exports, "StreamChannel", {
		enumerable: true,
		get: function() {
			return MemoryChannel_1.StreamChannel;
		}
	});
	Object.defineProperty(exports, "convertWebReadableStreamToNodeReadable", {
		enumerable: true,
		get: function() {
			return MemoryChannel_1.convertWebReadableStreamToNodeReadable;
		}
	});
	Object.defineProperty(exports, "convertWebWritableStreamToNodeWritable", {
		enumerable: true,
		get: function() {
			return MemoryChannel_1.convertWebWritableStreamToNodeWritable;
		}
	});
	const MemoryStorage_1 = require_MemoryStorage();
	Object.defineProperty(exports, "MemoryStorage", {
		enumerable: true,
		get: function() {
			return MemoryStorage_1.MemoryStorage;
		}
	});
	Object.defineProperty(exports, "LocalStorage", {
		enumerable: true,
		get: function() {
			return MemoryStorage_1.LocalStorage;
		}
	});
	exports.GameOfLifeIcon = __importDefault(require_GameOfLifeIcon()).default;
	exports.CryptoChannel = __importDefault(require_cryptoChannel()).default;
	const migration_1 = require_migration();
	Object.defineProperty(exports, "migrateVaultysId", {
		enumerable: true,
		get: function() {
			return migration_1.migrateVaultysId;
		}
	});
	Object.defineProperty(exports, "migrateIdManager", {
		enumerable: true,
		get: function() {
			return migration_1.migrateIdManager;
		}
	});
	exports.DeprecatedKeyManager = __importDefault(require_DeprecatedKeyManager()).default;
	const crypto = __importStar(require_crypto());
	exports.crypto = crypto;
	exports.Buffer = crypto.Buffer;
	if (typeof Symbol.dispose === "undefined") Symbol.dispose = Symbol("Symbol.dispose");
}));
export { require_node as t };
