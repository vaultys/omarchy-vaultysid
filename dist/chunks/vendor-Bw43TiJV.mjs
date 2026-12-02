import { t as __commonJSMin } from "./rolldown-runtime-TCK6c26A.mjs";
import { l as require_possible_typed_array_names } from "./vendor-BDpKAhv6.mjs";
var require_available_typed_arrays = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var possibleNames = require_possible_typed_array_names();
	var g = typeof globalThis === "undefined" ? global : globalThis;
	/** @type {import('.')} */
	module.exports = function availableTypedArrays() {
		var out = [];
		for (var i = 0; i < possibleNames.length; i++) if (typeof g[possibleNames[i]] === "function") out[out.length] = possibleNames[i];
		return out;
	};
}));
export { require_available_typed_arrays as t };
