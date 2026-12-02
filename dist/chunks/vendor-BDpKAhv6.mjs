import { i as __require, t as __commonJSMin } from "./rolldown-runtime-TCK6c26A.mjs";
import { n as require_which_typed_array, t as require_to_buffer$1 } from "./vendor-CONma5yo.mjs";
import { t as require_wrappy } from "./vendor-BYiKCDQG.mjs";
import { a as require_function_bind, o as require_es_define_property } from "./vendor-_N_ldBnz.mjs";
import { i as require_safe_buffer } from "./vendor-B5IgtYfj.mjs";
import { n as require_create_hash, t as require_create_hmac } from "./vendor-Br1eYwJf.mjs";
var require_ieee754 = /* @__PURE__ */ __commonJSMin(((exports) => {
	/*! ieee754. BSD-3-Clause License. Feross Aboukhadijeh <https://feross.org/opensource> */
	exports.read = function(buffer, offset, isLE, mLen, nBytes) {
		var e, m;
		var eLen = nBytes * 8 - mLen - 1;
		var eMax = (1 << eLen) - 1;
		var eBias = eMax >> 1;
		var nBits = -7;
		var i = isLE ? nBytes - 1 : 0;
		var d = isLE ? -1 : 1;
		var s = buffer[offset + i];
		i += d;
		e = s & (1 << -nBits) - 1;
		s >>= -nBits;
		nBits += eLen;
		for (; nBits > 0; e = e * 256 + buffer[offset + i], i += d, nBits -= 8);
		m = e & (1 << -nBits) - 1;
		e >>= -nBits;
		nBits += mLen;
		for (; nBits > 0; m = m * 256 + buffer[offset + i], i += d, nBits -= 8);
		if (e === 0) e = 1 - eBias;
		else if (e === eMax) return m ? NaN : (s ? -1 : 1) * Infinity;
		else {
			m = m + Math.pow(2, mLen);
			e = e - eBias;
		}
		return (s ? -1 : 1) * m * Math.pow(2, e - mLen);
	};
	exports.write = function(buffer, value, offset, isLE, mLen, nBytes) {
		var e, m, c;
		var eLen = nBytes * 8 - mLen - 1;
		var eMax = (1 << eLen) - 1;
		var eBias = eMax >> 1;
		var rt = mLen === 23 ? Math.pow(2, -24) - Math.pow(2, -77) : 0;
		var i = isLE ? 0 : nBytes - 1;
		var d = isLE ? 1 : -1;
		var s = value < 0 || value === 0 && 1 / value < 0 ? 1 : 0;
		value = Math.abs(value);
		if (isNaN(value) || value === Infinity) {
			m = isNaN(value) ? 1 : 0;
			e = eMax;
		} else {
			e = Math.floor(Math.log(value) / Math.LN2);
			if (value * (c = Math.pow(2, -e)) < 1) {
				e--;
				c *= 2;
			}
			if (e + eBias >= 1) value += rt / c;
			else value += rt * Math.pow(2, 1 - eBias);
			if (value * c >= 2) {
				e++;
				c /= 2;
			}
			if (e + eBias >= eMax) {
				m = 0;
				e = eMax;
			} else if (e + eBias >= 1) {
				m = (value * c - 1) * Math.pow(2, mLen);
				e = e + eBias;
			} else {
				m = value * Math.pow(2, eBias - 1) * Math.pow(2, mLen);
				e = 0;
			}
		}
		for (; mLen >= 8; buffer[offset + i] = m & 255, i += d, m /= 256, mLen -= 8);
		e = e << mLen | m;
		eLen += mLen;
		for (; eLen > 0; buffer[offset + i] = e & 255, i += d, e /= 256, eLen -= 8);
		buffer[offset + i - d] |= s * 128;
	};
}));
var require_lodash_chunk = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	/**
	* lodash (Custom Build) <https://lodash.com/>
	* Build: `lodash modularize exports="npm" -o ./`
	* Copyright jQuery Foundation and other contributors <https://jquery.org/>
	* Released under MIT license <https://lodash.com/license>
	* Based on Underscore.js 1.8.3 <http://underscorejs.org/LICENSE>
	* Copyright Jeremy Ashkenas, DocumentCloud and Investigative Reporters & Editors
	*/
	/** Used as references for various `Number` constants. */
	var INFINITY = 1 / 0;
	var MAX_SAFE_INTEGER = 9007199254740991;
	var MAX_INTEGER = 17976931348623157e292;
	var NAN = NaN;
	/** `Object#toString` result references. */
	var funcTag = "[object Function]";
	var genTag = "[object GeneratorFunction]";
	var symbolTag = "[object Symbol]";
	/** Used to match leading and trailing whitespace. */
	var reTrim = /^\s+|\s+$/g;
	/** Used to detect bad signed hexadecimal string values. */
	var reIsBadHex = /^[-+]0x[0-9a-f]+$/i;
	/** Used to detect binary string values. */
	var reIsBinary = /^0b[01]+$/i;
	/** Used to detect octal string values. */
	var reIsOctal = /^0o[0-7]+$/i;
	/** Used to detect unsigned integer values. */
	var reIsUint = /^(?:0|[1-9]\d*)$/;
	/** Built-in method references without a dependency on `root`. */
	var freeParseInt = parseInt;
	/**
	* Used to resolve the
	* [`toStringTag`](http://ecma-international.org/ecma-262/7.0/#sec-object.prototype.tostring)
	* of values.
	*/
	var objectToString = Object.prototype.toString;
	var nativeCeil = Math.ceil;
	var nativeMax = Math.max;
	/**
	* The base implementation of `_.slice` without an iteratee call guard.
	*
	* @private
	* @param {Array} array The array to slice.
	* @param {number} [start=0] The start position.
	* @param {number} [end=array.length] The end position.
	* @returns {Array} Returns the slice of `array`.
	*/
	function baseSlice(array, start, end) {
		var index = -1, length = array.length;
		if (start < 0) start = -start > length ? 0 : length + start;
		end = end > length ? length : end;
		if (end < 0) end += length;
		length = start > end ? 0 : end - start >>> 0;
		start >>>= 0;
		var result = Array(length);
		while (++index < length) result[index] = array[index + start];
		return result;
	}
	/**
	* Checks if `value` is a valid array-like index.
	*
	* @private
	* @param {*} value The value to check.
	* @param {number} [length=MAX_SAFE_INTEGER] The upper bounds of a valid index.
	* @returns {boolean} Returns `true` if `value` is a valid index, else `false`.
	*/
	function isIndex(value, length) {
		length = length == null ? MAX_SAFE_INTEGER : length;
		return !!length && (typeof value == "number" || reIsUint.test(value)) && value > -1 && value % 1 == 0 && value < length;
	}
	/**
	* Checks if the given arguments are from an iteratee call.
	*
	* @private
	* @param {*} value The potential iteratee value argument.
	* @param {*} index The potential iteratee index or key argument.
	* @param {*} object The potential iteratee object argument.
	* @returns {boolean} Returns `true` if the arguments are from an iteratee call,
	*  else `false`.
	*/
	function isIterateeCall(value, index, object) {
		if (!isObject(object)) return false;
		var type = typeof index;
		if (type == "number" ? isArrayLike(object) && isIndex(index, object.length) : type == "string" && index in object) return eq(object[index], value);
		return false;
	}
	/**
	* Creates an array of elements split into groups the length of `size`.
	* If `array` can't be split evenly, the final chunk will be the remaining
	* elements.
	*
	* @static
	* @memberOf _
	* @since 3.0.0
	* @category Array
	* @param {Array} array The array to process.
	* @param {number} [size=1] The length of each chunk
	* @param- {Object} [guard] Enables use as an iteratee for methods like `_.map`.
	* @returns {Array} Returns the new array of chunks.
	* @example
	*
	* _.chunk(['a', 'b', 'c', 'd'], 2);
	* // => [['a', 'b'], ['c', 'd']]
	*
	* _.chunk(['a', 'b', 'c', 'd'], 3);
	* // => [['a', 'b', 'c'], ['d']]
	*/
	function chunk(array, size, guard) {
		if (guard ? isIterateeCall(array, size, guard) : size === void 0) size = 1;
		else size = nativeMax(toInteger(size), 0);
		var length = array ? array.length : 0;
		if (!length || size < 1) return [];
		var index = 0, resIndex = 0, result = Array(nativeCeil(length / size));
		while (index < length) result[resIndex++] = baseSlice(array, index, index += size);
		return result;
	}
	/**
	* Performs a
	* [`SameValueZero`](http://ecma-international.org/ecma-262/7.0/#sec-samevaluezero)
	* comparison between two values to determine if they are equivalent.
	*
	* @static
	* @memberOf _
	* @since 4.0.0
	* @category Lang
	* @param {*} value The value to compare.
	* @param {*} other The other value to compare.
	* @returns {boolean} Returns `true` if the values are equivalent, else `false`.
	* @example
	*
	* var object = { 'a': 1 };
	* var other = { 'a': 1 };
	*
	* _.eq(object, object);
	* // => true
	*
	* _.eq(object, other);
	* // => false
	*
	* _.eq('a', 'a');
	* // => true
	*
	* _.eq('a', Object('a'));
	* // => false
	*
	* _.eq(NaN, NaN);
	* // => true
	*/
	function eq(value, other) {
		return value === other || value !== value && other !== other;
	}
	/**
	* Checks if `value` is array-like. A value is considered array-like if it's
	* not a function and has a `value.length` that's an integer greater than or
	* equal to `0` and less than or equal to `Number.MAX_SAFE_INTEGER`.
	*
	* @static
	* @memberOf _
	* @since 4.0.0
	* @category Lang
	* @param {*} value The value to check.
	* @returns {boolean} Returns `true` if `value` is array-like, else `false`.
	* @example
	*
	* _.isArrayLike([1, 2, 3]);
	* // => true
	*
	* _.isArrayLike(document.body.children);
	* // => true
	*
	* _.isArrayLike('abc');
	* // => true
	*
	* _.isArrayLike(_.noop);
	* // => false
	*/
	function isArrayLike(value) {
		return value != null && isLength(value.length) && !isFunction(value);
	}
	/**
	* Checks if `value` is classified as a `Function` object.
	*
	* @static
	* @memberOf _
	* @since 0.1.0
	* @category Lang
	* @param {*} value The value to check.
	* @returns {boolean} Returns `true` if `value` is a function, else `false`.
	* @example
	*
	* _.isFunction(_);
	* // => true
	*
	* _.isFunction(/abc/);
	* // => false
	*/
	function isFunction(value) {
		var tag = isObject(value) ? objectToString.call(value) : "";
		return tag == funcTag || tag == genTag;
	}
	/**
	* Checks if `value` is a valid array-like length.
	*
	* **Note:** This method is loosely based on
	* [`ToLength`](http://ecma-international.org/ecma-262/7.0/#sec-tolength).
	*
	* @static
	* @memberOf _
	* @since 4.0.0
	* @category Lang
	* @param {*} value The value to check.
	* @returns {boolean} Returns `true` if `value` is a valid length, else `false`.
	* @example
	*
	* _.isLength(3);
	* // => true
	*
	* _.isLength(Number.MIN_VALUE);
	* // => false
	*
	* _.isLength(Infinity);
	* // => false
	*
	* _.isLength('3');
	* // => false
	*/
	function isLength(value) {
		return typeof value == "number" && value > -1 && value % 1 == 0 && value <= MAX_SAFE_INTEGER;
	}
	/**
	* Checks if `value` is the
	* [language type](http://www.ecma-international.org/ecma-262/7.0/#sec-ecmascript-language-types)
	* of `Object`. (e.g. arrays, functions, objects, regexes, `new Number(0)`, and `new String('')`)
	*
	* @static
	* @memberOf _
	* @since 0.1.0
	* @category Lang
	* @param {*} value The value to check.
	* @returns {boolean} Returns `true` if `value` is an object, else `false`.
	* @example
	*
	* _.isObject({});
	* // => true
	*
	* _.isObject([1, 2, 3]);
	* // => true
	*
	* _.isObject(_.noop);
	* // => true
	*
	* _.isObject(null);
	* // => false
	*/
	function isObject(value) {
		var type = typeof value;
		return !!value && (type == "object" || type == "function");
	}
	/**
	* Checks if `value` is object-like. A value is object-like if it's not `null`
	* and has a `typeof` result of "object".
	*
	* @static
	* @memberOf _
	* @since 4.0.0
	* @category Lang
	* @param {*} value The value to check.
	* @returns {boolean} Returns `true` if `value` is object-like, else `false`.
	* @example
	*
	* _.isObjectLike({});
	* // => true
	*
	* _.isObjectLike([1, 2, 3]);
	* // => true
	*
	* _.isObjectLike(_.noop);
	* // => false
	*
	* _.isObjectLike(null);
	* // => false
	*/
	function isObjectLike(value) {
		return !!value && typeof value == "object";
	}
	/**
	* Checks if `value` is classified as a `Symbol` primitive or object.
	*
	* @static
	* @memberOf _
	* @since 4.0.0
	* @category Lang
	* @param {*} value The value to check.
	* @returns {boolean} Returns `true` if `value` is a symbol, else `false`.
	* @example
	*
	* _.isSymbol(Symbol.iterator);
	* // => true
	*
	* _.isSymbol('abc');
	* // => false
	*/
	function isSymbol(value) {
		return typeof value == "symbol" || isObjectLike(value) && objectToString.call(value) == symbolTag;
	}
	/**
	* Converts `value` to a finite number.
	*
	* @static
	* @memberOf _
	* @since 4.12.0
	* @category Lang
	* @param {*} value The value to convert.
	* @returns {number} Returns the converted number.
	* @example
	*
	* _.toFinite(3.2);
	* // => 3.2
	*
	* _.toFinite(Number.MIN_VALUE);
	* // => 5e-324
	*
	* _.toFinite(Infinity);
	* // => 1.7976931348623157e+308
	*
	* _.toFinite('3.2');
	* // => 3.2
	*/
	function toFinite(value) {
		if (!value) return value === 0 ? value : 0;
		value = toNumber(value);
		if (value === INFINITY || value === -Infinity) return (value < 0 ? -1 : 1) * MAX_INTEGER;
		return value === value ? value : 0;
	}
	/**
	* Converts `value` to an integer.
	*
	* **Note:** This method is loosely based on
	* [`ToInteger`](http://www.ecma-international.org/ecma-262/7.0/#sec-tointeger).
	*
	* @static
	* @memberOf _
	* @since 4.0.0
	* @category Lang
	* @param {*} value The value to convert.
	* @returns {number} Returns the converted integer.
	* @example
	*
	* _.toInteger(3.2);
	* // => 3
	*
	* _.toInteger(Number.MIN_VALUE);
	* // => 0
	*
	* _.toInteger(Infinity);
	* // => 1.7976931348623157e+308
	*
	* _.toInteger('3.2');
	* // => 3
	*/
	function toInteger(value) {
		var result = toFinite(value), remainder = result % 1;
		return result === result ? remainder ? result - remainder : result : 0;
	}
	/**
	* Converts `value` to a number.
	*
	* @static
	* @memberOf _
	* @since 4.0.0
	* @category Lang
	* @param {*} value The value to process.
	* @returns {number} Returns the number.
	* @example
	*
	* _.toNumber(3.2);
	* // => 3.2
	*
	* _.toNumber(Number.MIN_VALUE);
	* // => 5e-324
	*
	* _.toNumber(Infinity);
	* // => Infinity
	*
	* _.toNumber('3.2');
	* // => 3.2
	*/
	function toNumber(value) {
		if (typeof value == "number") return value;
		if (isSymbol(value)) return NAN;
		if (isObject(value)) {
			var other = typeof value.valueOf == "function" ? value.valueOf() : value;
			value = isObject(other) ? other + "" : other;
		}
		if (typeof value != "string") return value === 0 ? value : +value;
		value = value.replace(reTrim, "");
		var isBinary = reIsBinary.test(value);
		return isBinary || reIsOctal.test(value) ? freeParseInt(value.slice(2), isBinary ? 2 : 8) : reIsBadHex.test(value) ? NAN : +value;
	}
	module.exports = chunk;
}));
var require_once = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var wrappy = require_wrappy();
	module.exports = wrappy(once);
	module.exports.strict = wrappy(onceStrict);
	once.proto = once(function() {
		Object.defineProperty(Function.prototype, "once", {
			value: function() {
				return once(this);
			},
			configurable: true
		});
		Object.defineProperty(Function.prototype, "onceStrict", {
			value: function() {
				return onceStrict(this);
			},
			configurable: true
		});
	});
	function once(fn) {
		var f = function() {
			if (f.called) return f.value;
			f.called = true;
			return f.value = fn.apply(this, arguments);
		};
		f.called = false;
		return f;
	}
	function onceStrict(fn) {
		var f = function() {
			if (f.called) throw new Error(f.onceError);
			f.called = true;
			return f.value = fn.apply(this, arguments);
		};
		f.onceError = (fn.name || "Function wrapped with `once`") + " shouldn't be called more than once";
		f.called = false;
		return f;
	}
}));
var require_inherits_browser = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	if (typeof Object.create === "function") module.exports = function inherits(ctor, superCtor) {
		if (superCtor) {
			ctor.super_ = superCtor;
			ctor.prototype = Object.create(superCtor.prototype, { constructor: {
				value: ctor,
				enumerable: false,
				writable: true,
				configurable: true
			} });
		}
	};
	else module.exports = function inherits(ctor, superCtor) {
		if (superCtor) {
			ctor.super_ = superCtor;
			var TempCtor = function() {};
			TempCtor.prototype = superCtor.prototype;
			ctor.prototype = new TempCtor();
			ctor.prototype.constructor = ctor;
		}
	};
}));
var require_inherits = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	try {
		var util = __require("util");
		/* istanbul ignore next */
		if (typeof util.inherits !== "function") throw "";
		module.exports = util.inherits;
	} catch (e) {
		/* istanbul ignore next */
		module.exports = require_inherits_browser();
	}
}));
var require_lib = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	const stream = __require("stream");
	const { Buffer } = __require("buffer");
	const td = new TextDecoder("utf8", {
		fatal: true,
		ignoreBOM: true
	});
	module.exports = class NoFilter extends stream.Transform {
		/**
		* Create an instance of NoFilter.
		*
		* @param {string|Buffer|BufferEncoding|NoFilterOptions} [input] Source data.
		* @param {BufferEncoding|NoFilterOptions} [inputEncoding] Encoding
		*   name for input, ignored if input is not a String.
		* @param {NoFilterOptions} [options] Other options.
		*/
		constructor(input, inputEncoding, options = {}) {
			let inp = null;
			let inpE = null;
			switch (typeof input) {
				case "object":
					if (Buffer.isBuffer(input)) inp = input;
					else if (input) options = input;
					break;
				case "string":
					inp = input;
					break;
				case "undefined": break;
				default: throw new TypeError("Invalid input");
			}
			switch (typeof inputEncoding) {
				case "object":
					if (inputEncoding) options = inputEncoding;
					break;
				case "string":
					inpE = inputEncoding;
					break;
				case "undefined": break;
				default: throw new TypeError("Invalid inputEncoding");
			}
			if (!options || typeof options !== "object") throw new TypeError("Invalid options");
			if (inp == null) inp = options.input;
			if (inpE == null) inpE = options.inputEncoding;
			delete options.input;
			delete options.inputEncoding;
			const watchPipe = options.watchPipe == null ? true : options.watchPipe;
			delete options.watchPipe;
			const readError = Boolean(options.readError);
			delete options.readError;
			super(options);
			this.readError = readError;
			if (watchPipe) this.on("pipe", (readable) => {
				const om = readable._readableState.objectMode;
				if (this.length > 0 && om !== this._readableState.objectMode) throw new Error("Do not switch objectMode in the middle of the stream");
				this._readableState.objectMode = om;
				this._writableState.objectMode = om;
			});
			if (inp != null) this.end(inp, inpE);
		}
		/**
		* Is the given object a {NoFilter}?
		*
		* @param {object} obj The object to test.
		* @returns {boolean} True if obj is a NoFilter.
		*/
		static isNoFilter(obj) {
			return obj instanceof this;
		}
		/**
		* The same as nf1.compare(nf2). Useful for sorting an Array of NoFilters.
		*
		* @param {NoFilter} nf1 The first object to compare.
		* @param {NoFilter} nf2 The second object to compare.
		* @returns {number} -1, 0, 1 for less, equal, greater.
		* @throws {TypeError} Arguments not NoFilter instances.
		* @example
		* const arr = [new NoFilter('1234'), new NoFilter('0123')]
		* arr.sort(NoFilter.compare)
		*/
		static compare(nf1, nf2) {
			if (!(nf1 instanceof this)) throw new TypeError("Arguments must be NoFilters");
			if (nf1 === nf2) return 0;
			return nf1.compare(nf2);
		}
		/**
		* Returns a buffer which is the result of concatenating all the
		* NoFilters in the list together. If the list has no items, or if
		* the totalLength is 0, then it returns a zero-length buffer.
		*
		* If length is not provided, it is read from the buffers in the
		* list. However, this adds an additional loop to the function, so
		* it is faster to provide the length explicitly if you already know it.
		*
		* @param {Array<NoFilter>} list Inputs.  Must not be all either in object
		*   mode, or all not in object mode.
		* @param {number} [length=null] Number of bytes or objects to read.
		* @returns {Buffer|Array} The concatenated values as an array if in object
		*   mode, otherwise a Buffer.
		* @throws {TypeError} List not array of NoFilters.
		*/
		static concat(list, length) {
			if (!Array.isArray(list)) throw new TypeError("list argument must be an Array of NoFilters");
			if (list.length === 0 || length === 0) return Buffer.alloc(0);
			if (length == null) length = list.reduce((tot, nf) => {
				if (!(nf instanceof NoFilter)) throw new TypeError("list argument must be an Array of NoFilters");
				return tot + nf.length;
			}, 0);
			let allBufs = true;
			let allObjs = true;
			const bufs = list.map((nf) => {
				if (!(nf instanceof NoFilter)) throw new TypeError("list argument must be an Array of NoFilters");
				const buf = nf.slice();
				if (Buffer.isBuffer(buf)) allObjs = false;
				else allBufs = false;
				return buf;
			});
			if (allBufs) return Buffer.concat(bufs, length);
			if (allObjs) return [].concat(...bufs).slice(0, length);
			throw new Error("Concatenating mixed object and byte streams not supported");
		}
		/**
		* @ignore
		*/
		_transform(chunk, encoding, callback) {
			if (!this._readableState.objectMode && !Buffer.isBuffer(chunk)) chunk = Buffer.from(chunk, encoding);
			this.push(chunk);
			callback();
		}
		/**
		* @returns {Buffer[]} The current internal buffers.  They are layed out
		*   end to end.
		* @ignore
		*/
		_bufArray() {
			let bufs = this._readableState.buffer;
			if (!Array.isArray(bufs)) {
				let b = bufs.head;
				bufs = [];
				while (b != null) {
					bufs.push(b.data);
					b = b.next;
				}
			}
			return bufs;
		}
		/**
		* Pulls some data out of the internal buffer and returns it.
		* If there is no data available, then it will return null.
		*
		* If you pass in a size argument, then it will return that many bytes. If
		* size bytes are not available, then it will return null, unless we've
		* ended, in which case it will return the data remaining in the buffer.
		*
		* If you do not specify a size argument, then it will return all the data in
		* the internal buffer.
		*
		* @param {number} [size=null] Number of bytes to read.
		* @returns {string|Buffer|null} If no data or not enough data, null.  If
		*   decoding output a string, otherwise a Buffer.
		* @throws Error If readError is true and there was underflow.
		* @fires NoFilter#read When read from.
		*/
		read(size) {
			const buf = super.read(size);
			if (buf != null) {
				/**
				* Read event. Fired whenever anything is read from the stream.
				*
				* @event NoFilter#read
				* @param {Buffer|string|object} buf What was read.
				*/
				this.emit("read", buf);
				if (this.readError && buf.length < size) throw new Error(`Read ${buf.length}, wanted ${size}`);
			} else if (this.readError) throw new Error(`No data available, wanted ${size}`);
			return buf;
		}
		/**
		* Read the full number of bytes asked for, no matter how long it takes.
		* Fail if an error occurs in the meantime, or if the stream finishes before
		* enough data is available.
		*
		* Note: This function won't work fully correctly if you are using
		* stream-browserify (for example, on the Web).
		*
		* @param {number} size The number of bytes to read.
		* @returns {Promise<string|Buffer>} A promise for the data read.
		*/
		readFull(size) {
			let onReadable = null;
			let onFinish = null;
			let onError = null;
			return new Promise((resolve, reject) => {
				if (this.length >= size) {
					resolve(this.read(size));
					return;
				}
				if (this.writableFinished) {
					reject(/* @__PURE__ */ new Error(`Stream finished before ${size} bytes were available`));
					return;
				}
				onReadable = (chunk) => {
					if (this.length >= size) resolve(this.read(size));
				};
				onFinish = () => {
					reject(/* @__PURE__ */ new Error(`Stream finished before ${size} bytes were available`));
				};
				onError = reject;
				this.on("readable", onReadable);
				this.on("error", onError);
				this.on("finish", onFinish);
			}).finally(() => {
				if (onReadable) {
					this.removeListener("readable", onReadable);
					this.removeListener("error", onError);
					this.removeListener("finish", onFinish);
				}
			});
		}
		/**
		* Return a promise fulfilled with the full contents, after the 'finish'
		* event fires.  Errors on the stream cause the promise to be rejected.
		*
		* @param {Function} [cb=null] Finished/error callback used in *addition*
		*   to the promise.
		* @returns {Promise<Buffer|string>} Fulfilled when complete.
		*/
		promise(cb) {
			let done = false;
			return new Promise((resolve, reject) => {
				this.on("finish", () => {
					const data = this.read();
					if (cb != null && !done) {
						done = true;
						cb(null, data);
					}
					resolve(data);
				});
				this.on("error", (er) => {
					if (cb != null && !done) {
						done = true;
						cb(er);
					}
					reject(er);
				});
			});
		}
		/**
		* Returns a number indicating whether this comes before or after or is the
		* same as the other NoFilter in sort order.
		*
		* @param {NoFilter} other The other object to compare.
		* @returns {number} -1, 0, 1 for less, equal, greater.
		* @throws {TypeError} Arguments must be NoFilters.
		*/
		compare(other) {
			if (!(other instanceof NoFilter)) throw new TypeError("Arguments must be NoFilters");
			if (this === other) return 0;
			const buf1 = this.slice();
			const buf2 = other.slice();
			if (Buffer.isBuffer(buf1) && Buffer.isBuffer(buf2)) return buf1.compare(buf2);
			throw new Error("Cannot compare streams in object mode");
		}
		/**
		* Do these NoFilter's contain the same bytes?  Doesn't work if either is
		* in object mode.
		*
		* @param {NoFilter} other Other NoFilter to compare against.
		* @returns {boolean} Equal?
		*/
		equals(other) {
			return this.compare(other) === 0;
		}
		/**
		* Read bytes or objects without consuming them.  Useful for diagnostics.
		* Note: as a side-effect, concatenates multiple writes together into what
		* looks like a single write, so that this concat doesn't have to happen
		* multiple times when you're futzing with the same NoFilter.
		*
		* @param {number} [start=0] Beginning offset.
		* @param {number} [end=length] Ending offset.
		* @returns {Buffer|Array} If in object mode, an array of objects.  Otherwise,
		*   concatenated array of contents.
		*/
		slice(start, end) {
			if (this._readableState.objectMode) return this._bufArray().slice(start, end);
			const bufs = this._bufArray();
			switch (bufs.length) {
				case 0: return Buffer.alloc(0);
				case 1: return bufs[0].slice(start, end);
				default: return Buffer.concat(bufs).slice(start, end);
			}
		}
		/**
		* Get a byte by offset.  I didn't want to get into metaprogramming
		* to give you the `NoFilter[0]` syntax.
		*
		* @param {number} index The byte to retrieve.
		* @returns {number} 0-255.
		*/
		get(index) {
			return this.slice()[index];
		}
		/**
		* Return an object compatible with Buffer's toJSON implementation, so that
		* round-tripping will produce a Buffer.
		*
		* @returns {string|Array|{type: 'Buffer',data: number[]}} If in object mode,
		*   the objects.  Otherwise, JSON text.
		* @example <caption>output for 'foo', not in object mode</caption>
		* ({
		*   type: 'Buffer',
		*   data: [102, 111, 111],
		* })
		*/
		toJSON() {
			const b = this.slice();
			if (Buffer.isBuffer(b)) return b.toJSON();
			return b;
		}
		/**
		* Decodes and returns a string from buffer data encoded using the specified
		* character set encoding. If encoding is undefined or null, then encoding
		* defaults to 'utf8'. The start and end parameters default to 0 and
		* NoFilter.length when undefined.
		*
		* @param {BufferEncoding} [encoding='utf8'] Which to use for decoding?
		* @param {number} [start=0] Start offset.
		* @param {number} [end=length] End offset.
		* @returns {string} String version of the contents.
		*/
		toString(encoding, start, end) {
			const buf = this.slice(start, end);
			if (!Buffer.isBuffer(buf)) return JSON.stringify(buf);
			if (!encoding || encoding === "utf8") return td.decode(buf);
			return buf.toString(encoding);
		}
		/**
		* @ignore
		*/
		[Symbol.for("nodejs.util.inspect.custom")](depth, options) {
			const hex = this._bufArray().map((b) => {
				if (Buffer.isBuffer(b)) return options.stylize(b.toString("hex"), "string");
				return JSON.stringify(b);
			}).join(", ");
			return `${this.constructor.name} [${hex}]`;
		}
		/**
		* Current readable length, in bytes.
		*
		* @returns {number} Length of the contents.
		*/
		get length() {
			return this._readableState.length;
		}
		/**
		* Write a JavaScript BigInt to the stream.  Negative numbers will be
		* written as their 2's complement version.
		*
		* @param {bigint} val The value to write.
		* @returns {boolean} True on success.
		*/
		writeBigInt(val) {
			let str = val.toString(16);
			if (val < 0) {
				const sz = BigInt(Math.floor(str.length / 2));
				val = (BigInt(1) << sz * BigInt(8)) + val;
				str = val.toString(16);
			}
			if (str.length % 2) str = `0${str}`;
			return this.push(Buffer.from(str, "hex"));
		}
		/**
		* Read a variable-sized JavaScript unsigned BigInt from the stream.
		*
		* @param {number} [len=null] Number of bytes to read or all remaining
		*   if null.
		* @returns {bigint} A BigInt.
		*/
		readUBigInt(len) {
			const b = this.read(len);
			if (!Buffer.isBuffer(b)) return null;
			return BigInt(`0x${b.toString("hex")}`);
		}
		/**
		* Read a variable-sized JavaScript signed BigInt from the stream in 2's
		* complement format.
		*
		* @param {number} [len=null] Number of bytes to read or all remaining
		*   if null.
		* @returns {bigint} A BigInt.
		*/
		readBigInt(len) {
			const b = this.read(len);
			if (!Buffer.isBuffer(b)) return null;
			let ret = BigInt(`0x${b.toString("hex")}`);
			if (b[0] & 128) {
				const mask = BigInt(1) << BigInt(b.length) * BigInt(8);
				ret -= mask;
			}
			return ret;
		}
		/**
		* Write an 8-bit unsigned integer to the stream.  Adds 1 byte.
		*
		* @param {number} value 0..255.
		* @returns {boolean} True on success.
		*/
		writeUInt8(value) {
			const b = Buffer.from([value]);
			return this.push(b);
		}
		/**
		* Write a little-endian 16-bit unsigned integer to the stream.  Adds
		* 2 bytes.
		*
		* @param {number} value 0..65535.
		* @returns {boolean} True on success.
		*/
		writeUInt16LE(value) {
			const b = Buffer.alloc(2);
			b.writeUInt16LE(value);
			return this.push(b);
		}
		/**
		* Write a big-endian 16-bit unsigned integer to the stream.  Adds
		* 2 bytes.
		*
		* @param {number} value 0..65535.
		* @returns {boolean} True on success.
		*/
		writeUInt16BE(value) {
			const b = Buffer.alloc(2);
			b.writeUInt16BE(value);
			return this.push(b);
		}
		/**
		* Write a little-endian 32-bit unsigned integer to the stream.  Adds
		* 4 bytes.
		*
		* @param {number} value 0..2**32-1.
		* @returns {boolean} True on success.
		*/
		writeUInt32LE(value) {
			const b = Buffer.alloc(4);
			b.writeUInt32LE(value);
			return this.push(b);
		}
		/**
		* Write a big-endian 32-bit unsigned integer to the stream.  Adds
		* 4 bytes.
		*
		* @param {number} value 0..2**32-1.
		* @returns {boolean} True on success.
		*/
		writeUInt32BE(value) {
			const b = Buffer.alloc(4);
			b.writeUInt32BE(value);
			return this.push(b);
		}
		/**
		* Write a signed 8-bit integer to the stream.  Adds 1 byte.
		*
		* @param {number} value (-128)..127.
		* @returns {boolean} True on success.
		*/
		writeInt8(value) {
			const b = Buffer.from([value]);
			return this.push(b);
		}
		/**
		* Write a signed little-endian 16-bit integer to the stream.  Adds 2 bytes.
		*
		* @param {number} value (-32768)..32767.
		* @returns {boolean} True on success.
		*/
		writeInt16LE(value) {
			const b = Buffer.alloc(2);
			b.writeUInt16LE(value);
			return this.push(b);
		}
		/**
		* Write a signed big-endian 16-bit integer to the stream.  Adds 2 bytes.
		*
		* @param {number} value (-32768)..32767.
		* @returns {boolean} True on success.
		*/
		writeInt16BE(value) {
			const b = Buffer.alloc(2);
			b.writeUInt16BE(value);
			return this.push(b);
		}
		/**
		* Write a signed little-endian 32-bit integer to the stream.  Adds 4 bytes.
		*
		* @param {number} value (-2**31)..(2**31-1).
		* @returns {boolean} True on success.
		*/
		writeInt32LE(value) {
			const b = Buffer.alloc(4);
			b.writeUInt32LE(value);
			return this.push(b);
		}
		/**
		* Write a signed big-endian 32-bit integer to the stream.  Adds 4 bytes.
		*
		* @param {number} value (-2**31)..(2**31-1).
		* @returns {boolean} True on success.
		*/
		writeInt32BE(value) {
			const b = Buffer.alloc(4);
			b.writeUInt32BE(value);
			return this.push(b);
		}
		/**
		* Write a little-endian 32-bit float to the stream.  Adds 4 bytes.
		*
		* @param {number} value 32-bit float.
		* @returns {boolean} True on success.
		*/
		writeFloatLE(value) {
			const b = Buffer.alloc(4);
			b.writeFloatLE(value);
			return this.push(b);
		}
		/**
		* Write a big-endian 32-bit float to the stream.  Adds 4 bytes.
		*
		* @param {number} value 32-bit float.
		* @returns {boolean} True on success.
		*/
		writeFloatBE(value) {
			const b = Buffer.alloc(4);
			b.writeFloatBE(value);
			return this.push(b);
		}
		/**
		* Write a little-endian 64-bit double to the stream.  Adds 8 bytes.
		*
		* @param {number} value 64-bit float.
		* @returns {boolean} True on success.
		*/
		writeDoubleLE(value) {
			const b = Buffer.alloc(8);
			b.writeDoubleLE(value);
			return this.push(b);
		}
		/**
		* Write a big-endian 64-bit float to the stream.  Adds 8 bytes.
		*
		* @param {number} value 64-bit float.
		* @returns {boolean} True on success.
		*/
		writeDoubleBE(value) {
			const b = Buffer.alloc(8);
			b.writeDoubleBE(value);
			return this.push(b);
		}
		/**
		* Write a signed little-endian 64-bit BigInt to the stream.  Adds 8 bytes.
		*
		* @param {bigint} value BigInt.
		* @returns {boolean} True on success.
		*/
		writeBigInt64LE(value) {
			const b = Buffer.alloc(8);
			b.writeBigInt64LE(value);
			return this.push(b);
		}
		/**
		* Write a signed big-endian 64-bit BigInt to the stream.  Adds 8 bytes.
		*
		* @param {bigint} value BigInt.
		* @returns {boolean} True on success.
		*/
		writeBigInt64BE(value) {
			const b = Buffer.alloc(8);
			b.writeBigInt64BE(value);
			return this.push(b);
		}
		/**
		* Write an unsigned little-endian 64-bit BigInt to the stream.  Adds 8 bytes.
		*
		* @param {bigint} value Non-negative BigInt.
		* @returns {boolean} True on success.
		*/
		writeBigUInt64LE(value) {
			const b = Buffer.alloc(8);
			b.writeBigUInt64LE(value);
			return this.push(b);
		}
		/**
		* Write an unsigned big-endian 64-bit BigInt to the stream.  Adds 8 bytes.
		*
		* @param {bigint} value Non-negative BigInt.
		* @returns {boolean} True on success.
		*/
		writeBigUInt64BE(value) {
			const b = Buffer.alloc(8);
			b.writeBigUInt64BE(value);
			return this.push(b);
		}
		/**
		* Read an unsigned 8-bit integer from the stream.  Consumes 1 byte.
		*
		* @returns {number} Value read.
		*/
		readUInt8() {
			const b = this.read(1);
			if (!Buffer.isBuffer(b)) return null;
			return b.readUInt8();
		}
		/**
		* Read a little-endian unsigned 16-bit integer from the stream.
		* Consumes 2 bytes.
		*
		* @returns {number} Value read.
		*/
		readUInt16LE() {
			const b = this.read(2);
			if (!Buffer.isBuffer(b)) return null;
			return b.readUInt16LE();
		}
		/**
		* Read a little-endian unsigned 16-bit integer from the stream.
		* Consumes 2 bytes.
		*
		* @returns {number} Value read.
		*/
		readUInt16BE() {
			const b = this.read(2);
			if (!Buffer.isBuffer(b)) return null;
			return b.readUInt16BE();
		}
		/**
		* Read a little-endian unsigned 32-bit integer from the stream.
		* Consumes 4 bytes.
		*
		* @returns {number} Value read.
		*/
		readUInt32LE() {
			const b = this.read(4);
			if (!Buffer.isBuffer(b)) return null;
			return b.readUInt32LE();
		}
		/**
		* Read a little-endian unsigned 16-bit integer from the stream.
		* Consumes 4 bytes.
		*
		* @returns {number} Value read.
		*/
		readUInt32BE() {
			const b = this.read(4);
			if (!Buffer.isBuffer(b)) return null;
			return b.readUInt32BE();
		}
		/**
		* Read a signed 8-bit integer from the stream.  Consumes 1 byte.
		*
		* @returns {number} Value read.
		*/
		readInt8() {
			const b = this.read(1);
			if (!Buffer.isBuffer(b)) return null;
			return b.readInt8();
		}
		/**
		* Read a little-endian signed 16-bit integer from the stream.
		* Consumes 2 bytes.
		*
		* @returns {number} Value read.
		*/
		readInt16LE() {
			const b = this.read(2);
			if (!Buffer.isBuffer(b)) return null;
			return b.readInt16LE();
		}
		/**
		* Read a little-endian signed 16-bit integer from the stream.
		* Consumes 2 bytes.
		*
		* @returns {number} Value read.
		*/
		readInt16BE() {
			const b = this.read(2);
			if (!Buffer.isBuffer(b)) return null;
			return b.readInt16BE();
		}
		/**
		* Read a little-endian signed 32-bit integer from the stream.
		* Consumes 4 bytes.
		*
		* @returns {number} Value read.
		*/
		readInt32LE() {
			const b = this.read(4);
			if (!Buffer.isBuffer(b)) return null;
			return b.readInt32LE();
		}
		/**
		* Read a little-endian signed 16-bit integer from the stream.
		* Consumes 4 bytes.
		*
		* @returns {number} Value read.
		*/
		readInt32BE() {
			const b = this.read(4);
			if (!Buffer.isBuffer(b)) return null;
			return b.readInt32BE();
		}
		/**
		* Read a 32-bit little-endian float from the stream.
		* Consumes 4 bytes.
		*
		* @returns {number} Value read.
		*/
		readFloatLE() {
			const b = this.read(4);
			if (!Buffer.isBuffer(b)) return null;
			return b.readFloatLE();
		}
		/**
		* Read a 32-bit big-endian float from the stream.
		* Consumes 4 bytes.
		*
		* @returns {number} Value read.
		*/
		readFloatBE() {
			const b = this.read(4);
			if (!Buffer.isBuffer(b)) return null;
			return b.readFloatBE();
		}
		/**
		* Read a 64-bit little-endian float from the stream.
		* Consumes 8 bytes.
		*
		* @returns {number} Value read.
		*/
		readDoubleLE() {
			const b = this.read(8);
			if (!Buffer.isBuffer(b)) return null;
			return b.readDoubleLE();
		}
		/**
		* Read a 64-bit big-endian float from the stream.
		* Consumes 8 bytes.
		*
		* @returns {number} Value read.
		*/
		readDoubleBE() {
			const b = this.read(8);
			if (!Buffer.isBuffer(b)) return null;
			return b.readDoubleBE();
		}
		/**
		* Read a signed 64-bit little-endian BigInt from the stream.
		* Consumes 8 bytes.
		*
		* @returns {bigint} Value read.
		*/
		readBigInt64LE() {
			const b = this.read(8);
			if (!Buffer.isBuffer(b)) return null;
			return b.readBigInt64LE();
		}
		/**
		* Read a signed 64-bit big-endian BigInt from the stream.
		* Consumes 8 bytes.
		*
		* @returns {bigint} Value read.
		*/
		readBigInt64BE() {
			const b = this.read(8);
			if (!Buffer.isBuffer(b)) return null;
			return b.readBigInt64BE();
		}
		/**
		* Read an unsigned 64-bit little-endian BigInt from the stream.
		* Consumes 8 bytes.
		*
		* @returns {bigint} Value read.
		*/
		readBigUInt64LE() {
			const b = this.read(8);
			if (!Buffer.isBuffer(b)) return null;
			return b.readBigUInt64LE();
		}
		/**
		* Read an unsigned 64-bit big-endian BigInt from the stream.
		* Consumes 8 bytes.
		*
		* @returns {bigint} Value read.
		*/
		readBigUInt64BE() {
			const b = this.read(8);
			if (!Buffer.isBuffer(b)) return null;
			return b.readBigUInt64BE();
		}
	};
}));
var require_precondition = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var $isFinite = isFinite;
	var MAX_ALLOC = Math.pow(2, 30) - 1;
	module.exports = function(iterations, keylen) {
		if (typeof iterations !== "number") throw new TypeError("Iterations not a number");
		if (iterations < 0 || !$isFinite(iterations)) throw new TypeError("Bad iterations");
		if (typeof keylen !== "number") throw new TypeError("Key length not a number");
		if (keylen < 0 || keylen > MAX_ALLOC || keylen !== keylen) throw new TypeError("Bad key length");
		return keylen + 0;
	};
}));
var require_default_encoding = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var defaultEncoding;
	/* istanbul ignore next */
	if (global.process && global.process.browser) defaultEncoding = "utf-8";
	else if (global.process && global.process.version) defaultEncoding = parseInt(process.version.split(".")[0].slice(1), 10) >= 6 ? "utf-8" : "binary";
	else defaultEncoding = "utf-8";
	module.exports = defaultEncoding;
}));
var require_isarray = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var toString = {}.toString;
	module.exports = Array.isArray || function(arr) {
		return toString.call(arr) == "[object Array]";
	};
}));
var require_abs = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	/** @type {import('./abs')} */
	module.exports = Math.abs;
}));
var require_floor = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	/** @type {import('./floor')} */
	module.exports = Math.floor;
}));
var require_max = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	/** @type {import('./max')} */
	module.exports = Math.max;
}));
var require_min = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	/** @type {import('./min')} */
	module.exports = Math.min;
}));
var require_pow = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	/** @type {import('./pow')} */
	module.exports = Math.pow;
}));
var require_round = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	/** @type {import('./round')} */
	module.exports = Math.round;
}));
var require_isNaN = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	/** @type {import('./isNaN')} */
	module.exports = Number.isNaN || function isNaN(a) {
		return a !== a;
	};
}));
var require_sign = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var $isNaN = require_isNaN();
	/** @type {import('./sign')} */
	module.exports = function sign(number) {
		if ($isNaN(number) || number === 0) return number;
		return number < 0 ? -1 : 1;
	};
}));
var require_shams$1 = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	/** @type {import('./shams')} */
	module.exports = function hasSymbols() {
		if (typeof Symbol !== "function" || typeof Object.getOwnPropertySymbols !== "function") return false;
		if (typeof Symbol.iterator === "symbol") return true;
		/** @type {{ [k in symbol]?: unknown }} */
		var obj = {};
		var sym = Symbol("test");
		var symObj = Object(sym);
		if (typeof sym === "string") return false;
		if (Object.prototype.toString.call(sym) !== "[object Symbol]") return false;
		if (Object.prototype.toString.call(symObj) !== "[object Symbol]") return false;
		var symVal = 42;
		obj[sym] = symVal;
		for (var _ in obj) return false;
		if (typeof Object.keys === "function" && Object.keys(obj).length !== 0) return false;
		if (typeof Object.getOwnPropertyNames === "function" && Object.getOwnPropertyNames(obj).length !== 0) return false;
		var syms = Object.getOwnPropertySymbols(obj);
		if (syms.length !== 1 || syms[0] !== sym) return false;
		if (!Object.prototype.propertyIsEnumerable.call(obj, sym)) return false;
		if (typeof Object.getOwnPropertyDescriptor === "function") {
			var descriptor = Object.getOwnPropertyDescriptor(obj, sym);
			if (descriptor.value !== symVal || descriptor.enumerable !== true) return false;
		}
		return true;
	};
}));
var require_has_symbols = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var origSymbol = typeof Symbol !== "undefined" && Symbol;
	var hasSymbolSham = require_shams$1();
	/** @type {import('.')} */
	module.exports = function hasNativeSymbols() {
		if (typeof origSymbol !== "function") return false;
		if (typeof Symbol !== "function") return false;
		if (typeof origSymbol("foo") !== "symbol") return false;
		if (typeof Symbol("bar") !== "symbol") return false;
		return hasSymbolSham();
	};
}));
var require_hasown = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var call = Function.prototype.call;
	var $hasOwn = Object.prototype.hasOwnProperty;
	/** @type {import('.')} */
	module.exports = require_function_bind().call(call, $hasOwn);
}));
var require_is_callable = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var fnToStr = Function.prototype.toString;
	var reflectApply = typeof Reflect === "object" && Reflect !== null && Reflect.apply;
	var badArrayLike;
	var isCallableMarker;
	if (typeof reflectApply === "function" && typeof Object.defineProperty === "function") try {
		badArrayLike = Object.defineProperty({}, "length", { get: function() {
			throw isCallableMarker;
		} });
		isCallableMarker = {};
		reflectApply(function() {
			throw 42;
		}, null, badArrayLike);
	} catch (_) {
		if (_ !== isCallableMarker) reflectApply = null;
	}
	else reflectApply = null;
	var constructorRegex = /^\s*class\b/;
	var isES6ClassFn = function isES6ClassFunction(value) {
		try {
			var fnStr = fnToStr.call(value);
			return constructorRegex.test(fnStr);
		} catch (e) {
			return false;
		}
	};
	var tryFunctionObject = function tryFunctionToStr(value) {
		try {
			if (isES6ClassFn(value)) return false;
			fnToStr.call(value);
			return true;
		} catch (e) {
			return false;
		}
	};
	var toStr = Object.prototype.toString;
	var objectClass = "[object Object]";
	var fnClass = "[object Function]";
	var genClass = "[object GeneratorFunction]";
	var ddaClass = "[object HTMLAllCollection]";
	var ddaClass2 = "[object HTML document.all class]";
	var ddaClass3 = "[object HTMLCollection]";
	var hasToStringTag = typeof Symbol === "function" && !!Symbol.toStringTag;
	var isIE68 = !(0 in [,]);
	var isDDA = function isDocumentDotAll() {
		return false;
	};
	if (typeof document === "object") {
		var all = document.all;
		if (toStr.call(all) === toStr.call(document.all)) isDDA = function isDocumentDotAll(value) {
			if ((isIE68 || !value) && (typeof value === "undefined" || typeof value === "object")) try {
				var str = toStr.call(value);
				return (str === ddaClass || str === ddaClass2 || str === ddaClass3 || str === objectClass) && value("") == null;
			} catch (e) {}
			return false;
		};
	}
	module.exports = reflectApply ? function isCallable(value) {
		if (isDDA(value)) return true;
		if (!value) return false;
		if (typeof value !== "function" && typeof value !== "object") return false;
		try {
			reflectApply(value, null, badArrayLike);
		} catch (e) {
			if (e !== isCallableMarker) return false;
		}
		return !isES6ClassFn(value) && tryFunctionObject(value);
	} : function isCallable(value) {
		if (isDDA(value)) return true;
		if (!value) return false;
		if (typeof value !== "function" && typeof value !== "object") return false;
		if (hasToStringTag) return tryFunctionObject(value);
		if (isES6ClassFn(value)) return false;
		var strClass = toStr.call(value);
		if (strClass !== fnClass && strClass !== genClass && !/^\[object HTML/.test(strClass)) return false;
		return tryFunctionObject(value);
	};
}));
var require_possible_typed_array_names = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	/** @type {import('.')} */
	module.exports = [
		"Float16Array",
		"Float32Array",
		"Float64Array",
		"Int8Array",
		"Int16Array",
		"Int32Array",
		"Uint8Array",
		"Uint8ClampedArray",
		"Uint16Array",
		"Uint32Array",
		"BigInt64Array",
		"BigUint64Array"
	];
}));
var require_has_property_descriptors = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var $defineProperty = require_es_define_property();
	var hasPropertyDescriptors = function hasPropertyDescriptors() {
		return !!$defineProperty;
	};
	hasPropertyDescriptors.hasArrayLengthDefineBug = function hasArrayLengthDefineBug() {
		if (!$defineProperty) return null;
		try {
			return $defineProperty([], "length", { value: 1 }).length !== 1;
		} catch (e) {
			return true;
		}
	};
	module.exports = hasPropertyDescriptors;
}));
var require_shams = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var hasSymbols = require_shams$1();
	/** @type {import('.')} */
	module.exports = function hasToStringTagShams() {
		return hasSymbols() && !!Symbol.toStringTag;
	};
}));
var require_is_typed_array = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var whichTypedArray = require_which_typed_array();
	/** @type {import('.')} */
	module.exports = function isTypedArray(value) {
		return !!whichTypedArray(value);
	};
}));
var require_to_buffer = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var Buffer = require_safe_buffer().Buffer;
	var toBuffer = require_to_buffer$1();
	var useUint8Array = typeof Uint8Array !== "undefined";
	var isView = useUint8Array && typeof ArrayBuffer !== "undefined" && ArrayBuffer.isView;
	module.exports = function(thing, encoding, name) {
		if (typeof thing === "string" || Buffer.isBuffer(thing) || useUint8Array && thing instanceof Uint8Array || isView && isView(thing)) return toBuffer(thing, encoding);
		throw new TypeError(name + " must be a string, a Buffer, a Uint8Array, or a DataView");
	};
}));
var require_sync = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var sizes = {
		__proto__: null,
		md5: 16,
		sha1: 20,
		sha224: 28,
		sha256: 32,
		sha384: 48,
		sha512: 64,
		"sha512-256": 32,
		rmd160: 20,
		ripemd160: 20
	};
	var mapping = {
		__proto__: null,
		"sha-1": "sha1",
		"sha-224": "sha224",
		"sha-256": "sha256",
		"sha-384": "sha384",
		"sha-512": "sha512",
		"ripemd-160": "ripemd160"
	};
	var createHash = require_create_hash();
	var createHmac = require_create_hmac();
	var Buffer = require_safe_buffer().Buffer;
	var checkParameters = require_precondition();
	var defaultEncoding = require_default_encoding();
	var toBuffer = require_to_buffer();
	function pbkdf2(password, salt, iterations, keylen, digest) {
		keylen = checkParameters(iterations, keylen);
		password = toBuffer(password, defaultEncoding, "Password");
		salt = toBuffer(salt, defaultEncoding, "Salt");
		var lowerDigest = (digest || "sha1").toLowerCase();
		var mappedDigest = mapping[lowerDigest] || lowerDigest;
		var size = sizes[mappedDigest];
		if (typeof size !== "number" || !size) throw new TypeError("Digest algorithm not supported: " + digest);
		var blocksize = mappedDigest === "sha384" || mappedDigest === "sha512" || mappedDigest === "sha512-256" ? 128 : 64;
		if (password.length > blocksize) password = createHash(mappedDigest).update(password).digest();
		var DK = Buffer.allocUnsafe(keylen);
		var block1 = Buffer.allocUnsafe(salt.length + 4);
		salt.copy(block1, 0, 0, salt.length);
		var destPos = 0;
		var hLen = size;
		var l = Math.ceil(keylen / hLen);
		for (var i = 1; i <= l; i++) {
			block1.writeUInt32BE(i, salt.length);
			var T = createHmac(mappedDigest, password).update(block1).digest();
			var U = T;
			for (var j = 1; j < iterations; j++) {
				U = createHmac(mappedDigest, password).update(U).digest();
				for (var k = 0; k < hLen; k++) T[k] ^= U[k];
			}
			T.copy(DK, destPos);
			destPos += hLen;
		}
		return DK;
	}
	module.exports = pbkdf2;
}));
var require_async = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var Buffer = require_safe_buffer().Buffer;
	var checkParameters = require_precondition();
	var defaultEncoding = require_default_encoding();
	var sync = require_sync();
	var toBuffer = require_to_buffer();
	var ZERO_BUF;
	var subtle = global.crypto && global.crypto.subtle;
	var toBrowser = {
		sha: "SHA-1",
		"sha-1": "SHA-1",
		sha1: "SHA-1",
		sha256: "SHA-256",
		"sha-256": "SHA-256",
		sha384: "SHA-384",
		"sha-384": "SHA-384",
		"sha-512": "SHA-512",
		sha512: "SHA-512"
	};
	var checks = [];
	var nextTick;
	function getNextTick() {
		if (nextTick) return nextTick;
		if (global.process && global.process.nextTick) nextTick = global.process.nextTick;
		else if (global.queueMicrotask) nextTick = global.queueMicrotask;
		else if (global.setImmediate) nextTick = global.setImmediate;
		else nextTick = global.setTimeout;
		return nextTick;
	}
	function browserPbkdf2(password, salt, iterations, length, algo) {
		return subtle.importKey("raw", password, { name: "PBKDF2" }, false, ["deriveBits"]).then(function(key) {
			return subtle.deriveBits({
				name: "PBKDF2",
				salt,
				iterations,
				hash: { name: algo }
			}, key, length << 3);
		}).then(function(res) {
			return Buffer.from(res);
		});
	}
	function checkNative(algo) {
		if (global.process && !global.process.browser) return Promise.resolve(false);
		if (!subtle || !subtle.importKey || !subtle.deriveBits) return Promise.resolve(false);
		if (checks[algo] !== void 0) return checks[algo];
		ZERO_BUF = ZERO_BUF || Buffer.alloc(8);
		var prom = browserPbkdf2(ZERO_BUF, ZERO_BUF, 10, 128, algo).then(function() {
			return true;
		}, function() {
			return false;
		});
		checks[algo] = prom;
		return prom;
	}
	function resolvePromise(promise, callback) {
		promise.then(function(out) {
			getNextTick()(function() {
				callback(null, out);
			});
		}, function(e) {
			getNextTick()(function() {
				callback(e);
			});
		});
	}
	module.exports = function(password, salt, iterations, keylen, digest, callback) {
		if (typeof digest === "function") {
			callback = digest;
			digest = void 0;
		}
		keylen = checkParameters(iterations, keylen);
		password = toBuffer(password, defaultEncoding, "Password");
		salt = toBuffer(salt, defaultEncoding, "Salt");
		if (typeof callback !== "function") throw new Error("No callback provided to pbkdf2");
		digest = digest || "sha1";
		var algo = toBrowser[digest.toLowerCase()];
		if (!algo || typeof global.Promise !== "function") {
			getNextTick()(function() {
				var out;
				try {
					out = sync(password, salt, iterations, keylen, digest);
				} catch (e) {
					callback(e);
					return;
				}
				callback(null, out);
			});
			return;
		}
		resolvePromise(checkNative(algo).then(function(resp) {
			if (resp) return browserPbkdf2(password, salt, iterations, keylen, algo);
			return sync(password, salt, iterations, keylen, digest);
		}), callback);
	};
}));
var require_pbkdf2 = /* @__PURE__ */ __commonJSMin(((exports) => {
	var nativeImpl = __require("crypto");
	var checkParameters = require_precondition();
	var defaultEncoding = require_default_encoding();
	var toBuffer = require_to_buffer();
	function nativePBKDF2(password, salt, iterations, keylen, digest, callback) {
		keylen = checkParameters(iterations, keylen);
		password = toBuffer(password, defaultEncoding, "Password");
		salt = toBuffer(salt, defaultEncoding, "Salt");
		if (typeof digest === "function") {
			callback = digest;
			digest = "sha1";
		}
		if (typeof callback !== "function") throw new Error("No callback provided to pbkdf2");
		return nativeImpl.pbkdf2(password, salt, iterations, keylen, digest, callback);
	}
	function nativePBKDF2Sync(password, salt, iterations, keylen, digest) {
		keylen = checkParameters(iterations, keylen);
		password = toBuffer(password, defaultEncoding, "Password");
		salt = toBuffer(salt, defaultEncoding, "Salt");
		digest = digest || "sha1";
		return nativeImpl.pbkdf2Sync(password, salt, iterations, keylen, digest);
	}
	/* istanbul ignore next */
	if (!nativeImpl.pbkdf2Sync || nativeImpl.pbkdf2Sync.toString().indexOf("keylen, digest") === -1) {
		exports.pbkdf2Sync = require_sync();
		exports.pbkdf2 = require_async();
	} else {
		exports.pbkdf2Sync = nativePBKDF2Sync;
		exports.pbkdf2 = nativePBKDF2;
	}
}));
var require_minimalistic_assert = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	module.exports = assert;
	function assert(val, msg) {
		if (!val) throw new Error(msg || "Assertion failed");
	}
	assert.equal = function assertEqual(l, r, msg) {
		if (l != r) throw new Error(msg || "Assertion failed: " + l + " != " + r);
	};
}));
var require_utils$1 = /* @__PURE__ */ __commonJSMin(((exports) => {
	var assert = require_minimalistic_assert();
	exports.inherits = require_inherits();
	function isSurrogatePair(msg, i) {
		if ((msg.charCodeAt(i) & 64512) !== 55296) return false;
		if (i < 0 || i + 1 >= msg.length) return false;
		return (msg.charCodeAt(i + 1) & 64512) === 56320;
	}
	function toArray(msg, enc) {
		if (Array.isArray(msg)) return msg.slice();
		if (!msg) return [];
		var res = [];
		if (typeof msg === "string") {
			if (!enc) {
				var p = 0;
				for (var i = 0; i < msg.length; i++) {
					var c = msg.charCodeAt(i);
					if (c < 128) res[p++] = c;
					else if (c < 2048) {
						res[p++] = c >> 6 | 192;
						res[p++] = c & 63 | 128;
					} else if (isSurrogatePair(msg, i)) {
						c = 65536 + ((c & 1023) << 10) + (msg.charCodeAt(++i) & 1023);
						res[p++] = c >> 18 | 240;
						res[p++] = c >> 12 & 63 | 128;
						res[p++] = c >> 6 & 63 | 128;
						res[p++] = c & 63 | 128;
					} else {
						res[p++] = c >> 12 | 224;
						res[p++] = c >> 6 & 63 | 128;
						res[p++] = c & 63 | 128;
					}
				}
			} else if (enc === "hex") {
				msg = msg.replace(/[^a-z0-9]+/gi, "");
				if (msg.length % 2 !== 0) msg = "0" + msg;
				for (i = 0; i < msg.length; i += 2) res.push(parseInt(msg[i] + msg[i + 1], 16));
			}
		} else for (i = 0; i < msg.length; i++) res[i] = msg[i] | 0;
		return res;
	}
	exports.toArray = toArray;
	function toHex(msg) {
		var res = "";
		for (var i = 0; i < msg.length; i++) res += zero2(msg[i].toString(16));
		return res;
	}
	exports.toHex = toHex;
	function htonl(w) {
		return (w >>> 24 | w >>> 8 & 65280 | w << 8 & 16711680 | (w & 255) << 24) >>> 0;
	}
	exports.htonl = htonl;
	function toHex32(msg, endian) {
		var res = "";
		for (var i = 0; i < msg.length; i++) {
			var w = msg[i];
			if (endian === "little") w = htonl(w);
			res += zero8(w.toString(16));
		}
		return res;
	}
	exports.toHex32 = toHex32;
	function zero2(word) {
		if (word.length === 1) return "0" + word;
		else return word;
	}
	exports.zero2 = zero2;
	function zero8(word) {
		if (word.length === 7) return "0" + word;
		else if (word.length === 6) return "00" + word;
		else if (word.length === 5) return "000" + word;
		else if (word.length === 4) return "0000" + word;
		else if (word.length === 3) return "00000" + word;
		else if (word.length === 2) return "000000" + word;
		else if (word.length === 1) return "0000000" + word;
		else return word;
	}
	exports.zero8 = zero8;
	function join32(msg, start, end, endian) {
		var len = end - start;
		assert(len % 4 === 0);
		var res = new Array(len / 4);
		for (var i = 0, k = start; i < res.length; i++, k += 4) {
			var w;
			if (endian === "big") w = msg[k] << 24 | msg[k + 1] << 16 | msg[k + 2] << 8 | msg[k + 3];
			else w = msg[k + 3] << 24 | msg[k + 2] << 16 | msg[k + 1] << 8 | msg[k];
			res[i] = w >>> 0;
		}
		return res;
	}
	exports.join32 = join32;
	function split32(msg, endian) {
		var res = new Array(msg.length * 4);
		for (var i = 0, k = 0; i < msg.length; i++, k += 4) {
			var m = msg[i];
			if (endian === "big") {
				res[k] = m >>> 24;
				res[k + 1] = m >>> 16 & 255;
				res[k + 2] = m >>> 8 & 255;
				res[k + 3] = m & 255;
			} else {
				res[k + 3] = m >>> 24;
				res[k + 2] = m >>> 16 & 255;
				res[k + 1] = m >>> 8 & 255;
				res[k] = m & 255;
			}
		}
		return res;
	}
	exports.split32 = split32;
	function rotr32(w, b) {
		return w >>> b | w << 32 - b;
	}
	exports.rotr32 = rotr32;
	function rotl32(w, b) {
		return w << b | w >>> 32 - b;
	}
	exports.rotl32 = rotl32;
	function sum32(a, b) {
		return a + b >>> 0;
	}
	exports.sum32 = sum32;
	function sum32_3(a, b, c) {
		return a + b + c >>> 0;
	}
	exports.sum32_3 = sum32_3;
	function sum32_4(a, b, c, d) {
		return a + b + c + d >>> 0;
	}
	exports.sum32_4 = sum32_4;
	function sum32_5(a, b, c, d, e) {
		return a + b + c + d + e >>> 0;
	}
	exports.sum32_5 = sum32_5;
	function sum64(buf, pos, ah, al) {
		var bh = buf[pos];
		var lo = al + buf[pos + 1] >>> 0;
		buf[pos] = (lo < al ? 1 : 0) + ah + bh >>> 0;
		buf[pos + 1] = lo;
	}
	exports.sum64 = sum64;
	function sum64_hi(ah, al, bh, bl) {
		return (al + bl >>> 0 < al ? 1 : 0) + ah + bh >>> 0;
	}
	exports.sum64_hi = sum64_hi;
	function sum64_lo(ah, al, bh, bl) {
		return al + bl >>> 0;
	}
	exports.sum64_lo = sum64_lo;
	function sum64_4_hi(ah, al, bh, bl, ch, cl, dh, dl) {
		var carry = 0;
		var lo = al;
		lo = lo + bl >>> 0;
		carry += lo < al ? 1 : 0;
		lo = lo + cl >>> 0;
		carry += lo < cl ? 1 : 0;
		lo = lo + dl >>> 0;
		carry += lo < dl ? 1 : 0;
		return ah + bh + ch + dh + carry >>> 0;
	}
	exports.sum64_4_hi = sum64_4_hi;
	function sum64_4_lo(ah, al, bh, bl, ch, cl, dh, dl) {
		return al + bl + cl + dl >>> 0;
	}
	exports.sum64_4_lo = sum64_4_lo;
	function sum64_5_hi(ah, al, bh, bl, ch, cl, dh, dl, eh, el) {
		var carry = 0;
		var lo = al;
		lo = lo + bl >>> 0;
		carry += lo < al ? 1 : 0;
		lo = lo + cl >>> 0;
		carry += lo < cl ? 1 : 0;
		lo = lo + dl >>> 0;
		carry += lo < dl ? 1 : 0;
		lo = lo + el >>> 0;
		carry += lo < el ? 1 : 0;
		return ah + bh + ch + dh + eh + carry >>> 0;
	}
	exports.sum64_5_hi = sum64_5_hi;
	function sum64_5_lo(ah, al, bh, bl, ch, cl, dh, dl, eh, el) {
		return al + bl + cl + dl + el >>> 0;
	}
	exports.sum64_5_lo = sum64_5_lo;
	function rotr64_hi(ah, al, num) {
		return (al << 32 - num | ah >>> num) >>> 0;
	}
	exports.rotr64_hi = rotr64_hi;
	function rotr64_lo(ah, al, num) {
		return (ah << 32 - num | al >>> num) >>> 0;
	}
	exports.rotr64_lo = rotr64_lo;
	function shr64_hi(ah, al, num) {
		return ah >>> num;
	}
	exports.shr64_hi = shr64_hi;
	function shr64_lo(ah, al, num) {
		return (ah << 32 - num | al >>> num) >>> 0;
	}
	exports.shr64_lo = shr64_lo;
}));
var require_common$1 = /* @__PURE__ */ __commonJSMin(((exports) => {
	var utils = require_utils$1();
	var assert = require_minimalistic_assert();
	function BlockHash() {
		this.pending = null;
		this.pendingTotal = 0;
		this.blockSize = this.constructor.blockSize;
		this.outSize = this.constructor.outSize;
		this.hmacStrength = this.constructor.hmacStrength;
		this.padLength = this.constructor.padLength / 8;
		this.endian = "big";
		this._delta8 = this.blockSize / 8;
		this._delta32 = this.blockSize / 32;
	}
	exports.BlockHash = BlockHash;
	BlockHash.prototype.update = function update(msg, enc) {
		msg = utils.toArray(msg, enc);
		if (!this.pending) this.pending = msg;
		else this.pending = this.pending.concat(msg);
		this.pendingTotal += msg.length;
		if (this.pending.length >= this._delta8) {
			msg = this.pending;
			var r = msg.length % this._delta8;
			this.pending = msg.slice(msg.length - r, msg.length);
			if (this.pending.length === 0) this.pending = null;
			msg = utils.join32(msg, 0, msg.length - r, this.endian);
			for (var i = 0; i < msg.length; i += this._delta32) this._update(msg, i, i + this._delta32);
		}
		return this;
	};
	BlockHash.prototype.digest = function digest(enc) {
		this.update(this._pad());
		assert(this.pending === null);
		return this._digest(enc);
	};
	BlockHash.prototype._pad = function pad() {
		var len = this.pendingTotal;
		var bytes = this._delta8;
		var k = bytes - (len + this.padLength) % bytes;
		var res = new Array(k + this.padLength);
		res[0] = 128;
		for (var i = 1; i < k; i++) res[i] = 0;
		len <<= 3;
		if (this.endian === "big") {
			for (var t = 8; t < this.padLength; t++) res[i++] = 0;
			res[i++] = 0;
			res[i++] = 0;
			res[i++] = 0;
			res[i++] = 0;
			res[i++] = len >>> 24 & 255;
			res[i++] = len >>> 16 & 255;
			res[i++] = len >>> 8 & 255;
			res[i++] = len & 255;
		} else {
			res[i++] = len & 255;
			res[i++] = len >>> 8 & 255;
			res[i++] = len >>> 16 & 255;
			res[i++] = len >>> 24 & 255;
			res[i++] = 0;
			res[i++] = 0;
			res[i++] = 0;
			res[i++] = 0;
			for (t = 8; t < this.padLength; t++) res[i++] = 0;
		}
		return res;
	};
}));
var require_common = /* @__PURE__ */ __commonJSMin(((exports) => {
	var rotr32 = require_utils$1().rotr32;
	function ft_1(s, x, y, z) {
		if (s === 0) return ch32(x, y, z);
		if (s === 1 || s === 3) return p32(x, y, z);
		if (s === 2) return maj32(x, y, z);
	}
	exports.ft_1 = ft_1;
	function ch32(x, y, z) {
		return x & y ^ ~x & z;
	}
	exports.ch32 = ch32;
	function maj32(x, y, z) {
		return x & y ^ x & z ^ y & z;
	}
	exports.maj32 = maj32;
	function p32(x, y, z) {
		return x ^ y ^ z;
	}
	exports.p32 = p32;
	function s0_256(x) {
		return rotr32(x, 2) ^ rotr32(x, 13) ^ rotr32(x, 22);
	}
	exports.s0_256 = s0_256;
	function s1_256(x) {
		return rotr32(x, 6) ^ rotr32(x, 11) ^ rotr32(x, 25);
	}
	exports.s1_256 = s1_256;
	function g0_256(x) {
		return rotr32(x, 7) ^ rotr32(x, 18) ^ x >>> 3;
	}
	exports.g0_256 = g0_256;
	function g1_256(x) {
		return rotr32(x, 17) ^ rotr32(x, 19) ^ x >>> 10;
	}
	exports.g1_256 = g1_256;
}));
var require__1 = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var utils = require_utils$1();
	var common = require_common$1();
	var shaCommon = require_common();
	var rotl32 = utils.rotl32;
	var sum32 = utils.sum32;
	var sum32_5 = utils.sum32_5;
	var ft_1 = shaCommon.ft_1;
	var BlockHash = common.BlockHash;
	var sha1_K = [
		1518500249,
		1859775393,
		2400959708,
		3395469782
	];
	function SHA1() {
		if (!(this instanceof SHA1)) return new SHA1();
		BlockHash.call(this);
		this.h = [
			1732584193,
			4023233417,
			2562383102,
			271733878,
			3285377520
		];
		this.W = new Array(80);
	}
	utils.inherits(SHA1, BlockHash);
	module.exports = SHA1;
	SHA1.blockSize = 512;
	SHA1.outSize = 160;
	SHA1.hmacStrength = 80;
	SHA1.padLength = 64;
	SHA1.prototype._update = function _update(msg, start) {
		var W = this.W;
		for (var i = 0; i < 16; i++) W[i] = msg[start + i];
		for (; i < W.length; i++) W[i] = rotl32(W[i - 3] ^ W[i - 8] ^ W[i - 14] ^ W[i - 16], 1);
		var a = this.h[0];
		var b = this.h[1];
		var c = this.h[2];
		var d = this.h[3];
		var e = this.h[4];
		for (i = 0; i < W.length; i++) {
			var s = ~~(i / 20);
			var t = sum32_5(rotl32(a, 5), ft_1(s, b, c, d), e, W[i], sha1_K[s]);
			e = d;
			d = c;
			c = rotl32(b, 30);
			b = a;
			a = t;
		}
		this.h[0] = sum32(this.h[0], a);
		this.h[1] = sum32(this.h[1], b);
		this.h[2] = sum32(this.h[2], c);
		this.h[3] = sum32(this.h[3], d);
		this.h[4] = sum32(this.h[4], e);
	};
	SHA1.prototype._digest = function digest(enc) {
		if (enc === "hex") return utils.toHex32(this.h, "big");
		else return utils.split32(this.h, "big");
	};
}));
var require__256 = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var utils = require_utils$1();
	var common = require_common$1();
	var shaCommon = require_common();
	var assert = require_minimalistic_assert();
	var sum32 = utils.sum32;
	var sum32_4 = utils.sum32_4;
	var sum32_5 = utils.sum32_5;
	var ch32 = shaCommon.ch32;
	var maj32 = shaCommon.maj32;
	var s0_256 = shaCommon.s0_256;
	var s1_256 = shaCommon.s1_256;
	var g0_256 = shaCommon.g0_256;
	var g1_256 = shaCommon.g1_256;
	var BlockHash = common.BlockHash;
	var sha256_K = [
		1116352408,
		1899447441,
		3049323471,
		3921009573,
		961987163,
		1508970993,
		2453635748,
		2870763221,
		3624381080,
		310598401,
		607225278,
		1426881987,
		1925078388,
		2162078206,
		2614888103,
		3248222580,
		3835390401,
		4022224774,
		264347078,
		604807628,
		770255983,
		1249150122,
		1555081692,
		1996064986,
		2554220882,
		2821834349,
		2952996808,
		3210313671,
		3336571891,
		3584528711,
		113926993,
		338241895,
		666307205,
		773529912,
		1294757372,
		1396182291,
		1695183700,
		1986661051,
		2177026350,
		2456956037,
		2730485921,
		2820302411,
		3259730800,
		3345764771,
		3516065817,
		3600352804,
		4094571909,
		275423344,
		430227734,
		506948616,
		659060556,
		883997877,
		958139571,
		1322822218,
		1537002063,
		1747873779,
		1955562222,
		2024104815,
		2227730452,
		2361852424,
		2428436474,
		2756734187,
		3204031479,
		3329325298
	];
	function SHA256() {
		if (!(this instanceof SHA256)) return new SHA256();
		BlockHash.call(this);
		this.h = [
			1779033703,
			3144134277,
			1013904242,
			2773480762,
			1359893119,
			2600822924,
			528734635,
			1541459225
		];
		this.k = sha256_K;
		this.W = new Array(64);
	}
	utils.inherits(SHA256, BlockHash);
	module.exports = SHA256;
	SHA256.blockSize = 512;
	SHA256.outSize = 256;
	SHA256.hmacStrength = 192;
	SHA256.padLength = 64;
	SHA256.prototype._update = function _update(msg, start) {
		var W = this.W;
		for (var i = 0; i < 16; i++) W[i] = msg[start + i];
		for (; i < W.length; i++) W[i] = sum32_4(g1_256(W[i - 2]), W[i - 7], g0_256(W[i - 15]), W[i - 16]);
		var a = this.h[0];
		var b = this.h[1];
		var c = this.h[2];
		var d = this.h[3];
		var e = this.h[4];
		var f = this.h[5];
		var g = this.h[6];
		var h = this.h[7];
		assert(this.k.length === W.length);
		for (i = 0; i < W.length; i++) {
			var T1 = sum32_5(h, s1_256(e), ch32(e, f, g), this.k[i], W[i]);
			var T2 = sum32(s0_256(a), maj32(a, b, c));
			h = g;
			g = f;
			f = e;
			e = sum32(d, T1);
			d = c;
			c = b;
			b = a;
			a = sum32(T1, T2);
		}
		this.h[0] = sum32(this.h[0], a);
		this.h[1] = sum32(this.h[1], b);
		this.h[2] = sum32(this.h[2], c);
		this.h[3] = sum32(this.h[3], d);
		this.h[4] = sum32(this.h[4], e);
		this.h[5] = sum32(this.h[5], f);
		this.h[6] = sum32(this.h[6], g);
		this.h[7] = sum32(this.h[7], h);
	};
	SHA256.prototype._digest = function digest(enc) {
		if (enc === "hex") return utils.toHex32(this.h, "big");
		else return utils.split32(this.h, "big");
	};
}));
var require__224 = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var utils = require_utils$1();
	var SHA256 = require__256();
	function SHA224() {
		if (!(this instanceof SHA224)) return new SHA224();
		SHA256.call(this);
		this.h = [
			3238371032,
			914150663,
			812702999,
			4144912697,
			4290775857,
			1750603025,
			1694076839,
			3204075428
		];
	}
	utils.inherits(SHA224, SHA256);
	module.exports = SHA224;
	SHA224.blockSize = 512;
	SHA224.outSize = 224;
	SHA224.hmacStrength = 192;
	SHA224.padLength = 64;
	SHA224.prototype._digest = function digest(enc) {
		if (enc === "hex") return utils.toHex32(this.h.slice(0, 7), "big");
		else return utils.split32(this.h.slice(0, 7), "big");
	};
}));
var require__512 = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var utils = require_utils$1();
	var common = require_common$1();
	var assert = require_minimalistic_assert();
	var rotr64_hi = utils.rotr64_hi;
	var rotr64_lo = utils.rotr64_lo;
	var shr64_hi = utils.shr64_hi;
	var shr64_lo = utils.shr64_lo;
	var sum64 = utils.sum64;
	var sum64_hi = utils.sum64_hi;
	var sum64_lo = utils.sum64_lo;
	var sum64_4_hi = utils.sum64_4_hi;
	var sum64_4_lo = utils.sum64_4_lo;
	var sum64_5_hi = utils.sum64_5_hi;
	var sum64_5_lo = utils.sum64_5_lo;
	var BlockHash = common.BlockHash;
	var sha512_K = [
		1116352408,
		3609767458,
		1899447441,
		602891725,
		3049323471,
		3964484399,
		3921009573,
		2173295548,
		961987163,
		4081628472,
		1508970993,
		3053834265,
		2453635748,
		2937671579,
		2870763221,
		3664609560,
		3624381080,
		2734883394,
		310598401,
		1164996542,
		607225278,
		1323610764,
		1426881987,
		3590304994,
		1925078388,
		4068182383,
		2162078206,
		991336113,
		2614888103,
		633803317,
		3248222580,
		3479774868,
		3835390401,
		2666613458,
		4022224774,
		944711139,
		264347078,
		2341262773,
		604807628,
		2007800933,
		770255983,
		1495990901,
		1249150122,
		1856431235,
		1555081692,
		3175218132,
		1996064986,
		2198950837,
		2554220882,
		3999719339,
		2821834349,
		766784016,
		2952996808,
		2566594879,
		3210313671,
		3203337956,
		3336571891,
		1034457026,
		3584528711,
		2466948901,
		113926993,
		3758326383,
		338241895,
		168717936,
		666307205,
		1188179964,
		773529912,
		1546045734,
		1294757372,
		1522805485,
		1396182291,
		2643833823,
		1695183700,
		2343527390,
		1986661051,
		1014477480,
		2177026350,
		1206759142,
		2456956037,
		344077627,
		2730485921,
		1290863460,
		2820302411,
		3158454273,
		3259730800,
		3505952657,
		3345764771,
		106217008,
		3516065817,
		3606008344,
		3600352804,
		1432725776,
		4094571909,
		1467031594,
		275423344,
		851169720,
		430227734,
		3100823752,
		506948616,
		1363258195,
		659060556,
		3750685593,
		883997877,
		3785050280,
		958139571,
		3318307427,
		1322822218,
		3812723403,
		1537002063,
		2003034995,
		1747873779,
		3602036899,
		1955562222,
		1575990012,
		2024104815,
		1125592928,
		2227730452,
		2716904306,
		2361852424,
		442776044,
		2428436474,
		593698344,
		2756734187,
		3733110249,
		3204031479,
		2999351573,
		3329325298,
		3815920427,
		3391569614,
		3928383900,
		3515267271,
		566280711,
		3940187606,
		3454069534,
		4118630271,
		4000239992,
		116418474,
		1914138554,
		174292421,
		2731055270,
		289380356,
		3203993006,
		460393269,
		320620315,
		685471733,
		587496836,
		852142971,
		1086792851,
		1017036298,
		365543100,
		1126000580,
		2618297676,
		1288033470,
		3409855158,
		1501505948,
		4234509866,
		1607167915,
		987167468,
		1816402316,
		1246189591
	];
	function SHA512() {
		if (!(this instanceof SHA512)) return new SHA512();
		BlockHash.call(this);
		this.h = [
			1779033703,
			4089235720,
			3144134277,
			2227873595,
			1013904242,
			4271175723,
			2773480762,
			1595750129,
			1359893119,
			2917565137,
			2600822924,
			725511199,
			528734635,
			4215389547,
			1541459225,
			327033209
		];
		this.k = sha512_K;
		this.W = new Array(160);
	}
	utils.inherits(SHA512, BlockHash);
	module.exports = SHA512;
	SHA512.blockSize = 1024;
	SHA512.outSize = 512;
	SHA512.hmacStrength = 192;
	SHA512.padLength = 128;
	SHA512.prototype._prepareBlock = function _prepareBlock(msg, start) {
		var W = this.W;
		for (var i = 0; i < 32; i++) W[i] = msg[start + i];
		for (; i < W.length; i += 2) {
			var c0_hi = g1_512_hi(W[i - 4], W[i - 3]);
			var c0_lo = g1_512_lo(W[i - 4], W[i - 3]);
			var c1_hi = W[i - 14];
			var c1_lo = W[i - 13];
			var c2_hi = g0_512_hi(W[i - 30], W[i - 29]);
			var c2_lo = g0_512_lo(W[i - 30], W[i - 29]);
			var c3_hi = W[i - 32];
			var c3_lo = W[i - 31];
			W[i] = sum64_4_hi(c0_hi, c0_lo, c1_hi, c1_lo, c2_hi, c2_lo, c3_hi, c3_lo);
			W[i + 1] = sum64_4_lo(c0_hi, c0_lo, c1_hi, c1_lo, c2_hi, c2_lo, c3_hi, c3_lo);
		}
	};
	SHA512.prototype._update = function _update(msg, start) {
		this._prepareBlock(msg, start);
		var W = this.W;
		var ah = this.h[0];
		var al = this.h[1];
		var bh = this.h[2];
		var bl = this.h[3];
		var ch = this.h[4];
		var cl = this.h[5];
		var dh = this.h[6];
		var dl = this.h[7];
		var eh = this.h[8];
		var el = this.h[9];
		var fh = this.h[10];
		var fl = this.h[11];
		var gh = this.h[12];
		var gl = this.h[13];
		var hh = this.h[14];
		var hl = this.h[15];
		assert(this.k.length === W.length);
		for (var i = 0; i < W.length; i += 2) {
			var c0_hi = hh;
			var c0_lo = hl;
			var c1_hi = s1_512_hi(eh, el);
			var c1_lo = s1_512_lo(eh, el);
			var c2_hi = ch64_hi(eh, el, fh, fl, gh, gl);
			var c2_lo = ch64_lo(eh, el, fh, fl, gh, gl);
			var c3_hi = this.k[i];
			var c3_lo = this.k[i + 1];
			var c4_hi = W[i];
			var c4_lo = W[i + 1];
			var T1_hi = sum64_5_hi(c0_hi, c0_lo, c1_hi, c1_lo, c2_hi, c2_lo, c3_hi, c3_lo, c4_hi, c4_lo);
			var T1_lo = sum64_5_lo(c0_hi, c0_lo, c1_hi, c1_lo, c2_hi, c2_lo, c3_hi, c3_lo, c4_hi, c4_lo);
			c0_hi = s0_512_hi(ah, al);
			c0_lo = s0_512_lo(ah, al);
			c1_hi = maj64_hi(ah, al, bh, bl, ch, cl);
			c1_lo = maj64_lo(ah, al, bh, bl, ch, cl);
			var T2_hi = sum64_hi(c0_hi, c0_lo, c1_hi, c1_lo);
			var T2_lo = sum64_lo(c0_hi, c0_lo, c1_hi, c1_lo);
			hh = gh;
			hl = gl;
			gh = fh;
			gl = fl;
			fh = eh;
			fl = el;
			eh = sum64_hi(dh, dl, T1_hi, T1_lo);
			el = sum64_lo(dl, dl, T1_hi, T1_lo);
			dh = ch;
			dl = cl;
			ch = bh;
			cl = bl;
			bh = ah;
			bl = al;
			ah = sum64_hi(T1_hi, T1_lo, T2_hi, T2_lo);
			al = sum64_lo(T1_hi, T1_lo, T2_hi, T2_lo);
		}
		sum64(this.h, 0, ah, al);
		sum64(this.h, 2, bh, bl);
		sum64(this.h, 4, ch, cl);
		sum64(this.h, 6, dh, dl);
		sum64(this.h, 8, eh, el);
		sum64(this.h, 10, fh, fl);
		sum64(this.h, 12, gh, gl);
		sum64(this.h, 14, hh, hl);
	};
	SHA512.prototype._digest = function digest(enc) {
		if (enc === "hex") return utils.toHex32(this.h, "big");
		else return utils.split32(this.h, "big");
	};
	function ch64_hi(xh, xl, yh, yl, zh) {
		var r = xh & yh ^ ~xh & zh;
		if (r < 0) r += 4294967296;
		return r;
	}
	function ch64_lo(xh, xl, yh, yl, zh, zl) {
		var r = xl & yl ^ ~xl & zl;
		if (r < 0) r += 4294967296;
		return r;
	}
	function maj64_hi(xh, xl, yh, yl, zh) {
		var r = xh & yh ^ xh & zh ^ yh & zh;
		if (r < 0) r += 4294967296;
		return r;
	}
	function maj64_lo(xh, xl, yh, yl, zh, zl) {
		var r = xl & yl ^ xl & zl ^ yl & zl;
		if (r < 0) r += 4294967296;
		return r;
	}
	function s0_512_hi(xh, xl) {
		var c0_hi = rotr64_hi(xh, xl, 28);
		var c1_hi = rotr64_hi(xl, xh, 2);
		var c2_hi = rotr64_hi(xl, xh, 7);
		var r = c0_hi ^ c1_hi ^ c2_hi;
		if (r < 0) r += 4294967296;
		return r;
	}
	function s0_512_lo(xh, xl) {
		var c0_lo = rotr64_lo(xh, xl, 28);
		var c1_lo = rotr64_lo(xl, xh, 2);
		var c2_lo = rotr64_lo(xl, xh, 7);
		var r = c0_lo ^ c1_lo ^ c2_lo;
		if (r < 0) r += 4294967296;
		return r;
	}
	function s1_512_hi(xh, xl) {
		var c0_hi = rotr64_hi(xh, xl, 14);
		var c1_hi = rotr64_hi(xh, xl, 18);
		var c2_hi = rotr64_hi(xl, xh, 9);
		var r = c0_hi ^ c1_hi ^ c2_hi;
		if (r < 0) r += 4294967296;
		return r;
	}
	function s1_512_lo(xh, xl) {
		var c0_lo = rotr64_lo(xh, xl, 14);
		var c1_lo = rotr64_lo(xh, xl, 18);
		var c2_lo = rotr64_lo(xl, xh, 9);
		var r = c0_lo ^ c1_lo ^ c2_lo;
		if (r < 0) r += 4294967296;
		return r;
	}
	function g0_512_hi(xh, xl) {
		var c0_hi = rotr64_hi(xh, xl, 1);
		var c1_hi = rotr64_hi(xh, xl, 8);
		var c2_hi = shr64_hi(xh, xl, 7);
		var r = c0_hi ^ c1_hi ^ c2_hi;
		if (r < 0) r += 4294967296;
		return r;
	}
	function g0_512_lo(xh, xl) {
		var c0_lo = rotr64_lo(xh, xl, 1);
		var c1_lo = rotr64_lo(xh, xl, 8);
		var c2_lo = shr64_lo(xh, xl, 7);
		var r = c0_lo ^ c1_lo ^ c2_lo;
		if (r < 0) r += 4294967296;
		return r;
	}
	function g1_512_hi(xh, xl) {
		var c0_hi = rotr64_hi(xh, xl, 19);
		var c1_hi = rotr64_hi(xl, xh, 29);
		var c2_hi = shr64_hi(xh, xl, 6);
		var r = c0_hi ^ c1_hi ^ c2_hi;
		if (r < 0) r += 4294967296;
		return r;
	}
	function g1_512_lo(xh, xl) {
		var c0_lo = rotr64_lo(xh, xl, 19);
		var c1_lo = rotr64_lo(xl, xh, 29);
		var c2_lo = shr64_lo(xh, xl, 6);
		var r = c0_lo ^ c1_lo ^ c2_lo;
		if (r < 0) r += 4294967296;
		return r;
	}
}));
var require__384 = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var utils = require_utils$1();
	var SHA512 = require__512();
	function SHA384() {
		if (!(this instanceof SHA384)) return new SHA384();
		SHA512.call(this);
		this.h = [
			3418070365,
			3238371032,
			1654270250,
			914150663,
			2438529370,
			812702999,
			355462360,
			4144912697,
			1731405415,
			4290775857,
			2394180231,
			1750603025,
			3675008525,
			1694076839,
			1203062813,
			3204075428
		];
	}
	utils.inherits(SHA384, SHA512);
	module.exports = SHA384;
	SHA384.blockSize = 1024;
	SHA384.outSize = 384;
	SHA384.hmacStrength = 192;
	SHA384.padLength = 128;
	SHA384.prototype._digest = function digest(enc) {
		if (enc === "hex") return utils.toHex32(this.h.slice(0, 12), "big");
		else return utils.split32(this.h.slice(0, 12), "big");
	};
}));
var require_sha = /* @__PURE__ */ __commonJSMin(((exports) => {
	exports.sha1 = require__1();
	exports.sha224 = require__224();
	exports.sha256 = require__256();
	exports.sha384 = require__384();
	exports.sha512 = require__512();
}));
var require_ripemd = /* @__PURE__ */ __commonJSMin(((exports) => {
	var utils = require_utils$1();
	var common = require_common$1();
	var rotl32 = utils.rotl32;
	var sum32 = utils.sum32;
	var sum32_3 = utils.sum32_3;
	var sum32_4 = utils.sum32_4;
	var BlockHash = common.BlockHash;
	function RIPEMD160() {
		if (!(this instanceof RIPEMD160)) return new RIPEMD160();
		BlockHash.call(this);
		this.h = [
			1732584193,
			4023233417,
			2562383102,
			271733878,
			3285377520
		];
		this.endian = "little";
	}
	utils.inherits(RIPEMD160, BlockHash);
	exports.ripemd160 = RIPEMD160;
	RIPEMD160.blockSize = 512;
	RIPEMD160.outSize = 160;
	RIPEMD160.hmacStrength = 192;
	RIPEMD160.padLength = 64;
	RIPEMD160.prototype._update = function update(msg, start) {
		var A = this.h[0];
		var B = this.h[1];
		var C = this.h[2];
		var D = this.h[3];
		var E = this.h[4];
		var Ah = A;
		var Bh = B;
		var Ch = C;
		var Dh = D;
		var Eh = E;
		for (var j = 0; j < 80; j++) {
			var T = sum32(rotl32(sum32_4(A, f(j, B, C, D), msg[r[j] + start], K(j)), s[j]), E);
			A = E;
			E = D;
			D = rotl32(C, 10);
			C = B;
			B = T;
			T = sum32(rotl32(sum32_4(Ah, f(79 - j, Bh, Ch, Dh), msg[rh[j] + start], Kh(j)), sh[j]), Eh);
			Ah = Eh;
			Eh = Dh;
			Dh = rotl32(Ch, 10);
			Ch = Bh;
			Bh = T;
		}
		T = sum32_3(this.h[1], C, Dh);
		this.h[1] = sum32_3(this.h[2], D, Eh);
		this.h[2] = sum32_3(this.h[3], E, Ah);
		this.h[3] = sum32_3(this.h[4], A, Bh);
		this.h[4] = sum32_3(this.h[0], B, Ch);
		this.h[0] = T;
	};
	RIPEMD160.prototype._digest = function digest(enc) {
		if (enc === "hex") return utils.toHex32(this.h, "little");
		else return utils.split32(this.h, "little");
	};
	function f(j, x, y, z) {
		if (j <= 15) return x ^ y ^ z;
		else if (j <= 31) return x & y | ~x & z;
		else if (j <= 47) return (x | ~y) ^ z;
		else if (j <= 63) return x & z | y & ~z;
		else return x ^ (y | ~z);
	}
	function K(j) {
		if (j <= 15) return 0;
		else if (j <= 31) return 1518500249;
		else if (j <= 47) return 1859775393;
		else if (j <= 63) return 2400959708;
		else return 2840853838;
	}
	function Kh(j) {
		if (j <= 15) return 1352829926;
		else if (j <= 31) return 1548603684;
		else if (j <= 47) return 1836072691;
		else if (j <= 63) return 2053994217;
		else return 0;
	}
	var r = [
		0,
		1,
		2,
		3,
		4,
		5,
		6,
		7,
		8,
		9,
		10,
		11,
		12,
		13,
		14,
		15,
		7,
		4,
		13,
		1,
		10,
		6,
		15,
		3,
		12,
		0,
		9,
		5,
		2,
		14,
		11,
		8,
		3,
		10,
		14,
		4,
		9,
		15,
		8,
		1,
		2,
		7,
		0,
		6,
		13,
		11,
		5,
		12,
		1,
		9,
		11,
		10,
		0,
		8,
		12,
		4,
		13,
		3,
		7,
		15,
		14,
		5,
		6,
		2,
		4,
		0,
		5,
		9,
		7,
		12,
		2,
		10,
		14,
		1,
		3,
		8,
		11,
		6,
		15,
		13
	];
	var rh = [
		5,
		14,
		7,
		0,
		9,
		2,
		11,
		4,
		13,
		6,
		15,
		8,
		1,
		10,
		3,
		12,
		6,
		11,
		3,
		7,
		0,
		13,
		5,
		10,
		14,
		15,
		8,
		12,
		4,
		9,
		1,
		2,
		15,
		5,
		1,
		3,
		7,
		14,
		6,
		9,
		11,
		8,
		12,
		2,
		10,
		0,
		4,
		13,
		8,
		6,
		4,
		1,
		3,
		11,
		15,
		0,
		5,
		12,
		2,
		13,
		9,
		7,
		10,
		14,
		12,
		15,
		10,
		4,
		1,
		5,
		8,
		7,
		6,
		2,
		13,
		14,
		0,
		3,
		9,
		11
	];
	var s = [
		11,
		14,
		15,
		12,
		5,
		8,
		7,
		9,
		11,
		13,
		14,
		15,
		6,
		7,
		9,
		8,
		7,
		6,
		8,
		13,
		11,
		9,
		7,
		15,
		7,
		12,
		15,
		9,
		11,
		7,
		13,
		12,
		11,
		13,
		6,
		7,
		14,
		9,
		13,
		15,
		14,
		8,
		13,
		6,
		5,
		12,
		7,
		5,
		11,
		12,
		14,
		15,
		14,
		15,
		9,
		8,
		9,
		14,
		5,
		6,
		8,
		6,
		5,
		12,
		9,
		15,
		5,
		11,
		6,
		8,
		13,
		12,
		5,
		12,
		13,
		14,
		11,
		8,
		5,
		6
	];
	var sh = [
		8,
		9,
		9,
		11,
		13,
		15,
		15,
		5,
		7,
		7,
		8,
		11,
		14,
		14,
		12,
		6,
		9,
		13,
		15,
		7,
		12,
		8,
		9,
		11,
		7,
		7,
		12,
		7,
		6,
		15,
		13,
		11,
		9,
		7,
		15,
		11,
		8,
		6,
		6,
		14,
		12,
		13,
		5,
		14,
		13,
		13,
		7,
		5,
		15,
		5,
		8,
		11,
		14,
		14,
		6,
		14,
		6,
		9,
		12,
		9,
		12,
		5,
		15,
		8,
		8,
		5,
		12,
		9,
		12,
		5,
		14,
		6,
		8,
		13,
		6,
		5,
		15,
		13,
		11,
		11
	];
}));
var require_hmac = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var utils = require_utils$1();
	var assert = require_minimalistic_assert();
	function Hmac(hash, key, enc) {
		if (!(this instanceof Hmac)) return new Hmac(hash, key, enc);
		this.Hash = hash;
		this.blockSize = hash.blockSize / 8;
		this.outSize = hash.outSize / 8;
		this.inner = null;
		this.outer = null;
		this._init(utils.toArray(key, enc));
	}
	module.exports = Hmac;
	Hmac.prototype._init = function init(key) {
		if (key.length > this.blockSize) key = new this.Hash().update(key).digest();
		assert(key.length <= this.blockSize);
		for (var i = key.length; i < this.blockSize; i++) key.push(0);
		for (i = 0; i < key.length; i++) key[i] ^= 54;
		this.inner = new this.Hash().update(key);
		for (i = 0; i < key.length; i++) key[i] ^= 106;
		this.outer = new this.Hash().update(key);
	};
	Hmac.prototype.update = function update(msg, enc) {
		this.inner.update(msg, enc);
		return this;
	};
	Hmac.prototype.digest = function digest(enc) {
		this.outer.update(this.inner.digest());
		return this.outer.digest(enc);
	};
}));
var require_hash = /* @__PURE__ */ __commonJSMin(((exports) => {
	var hash = exports;
	hash.utils = require_utils$1();
	hash.common = require_common$1();
	hash.sha = require_sha();
	hash.ripemd = require_ripemd();
	hash.hmac = require_hmac();
	hash.sha1 = hash.sha.sha1;
	hash.sha256 = hash.sha.sha256;
	hash.sha224 = hash.sha.sha224;
	hash.sha384 = hash.sha.sha384;
	hash.sha512 = hash.sha.sha512;
	hash.ripemd160 = hash.ripemd.ripemd160;
}));
var require_utils = /* @__PURE__ */ __commonJSMin(((exports) => {
	var utils = exports;
	function toArray(msg, enc) {
		if (Array.isArray(msg)) return msg.slice();
		if (!msg) return [];
		var res = [];
		if (typeof msg !== "string") {
			for (var i = 0; i < msg.length; i++) res[i] = msg[i] | 0;
			return res;
		}
		if (enc === "hex") {
			msg = msg.replace(/[^a-z0-9]+/gi, "");
			if (msg.length % 2 !== 0) msg = "0" + msg;
			for (var i = 0; i < msg.length; i += 2) res.push(parseInt(msg[i] + msg[i + 1], 16));
		} else for (var i = 0; i < msg.length; i++) {
			var c = msg.charCodeAt(i);
			var hi = c >> 8;
			var lo = c & 255;
			if (hi) res.push(hi, lo);
			else res.push(lo);
		}
		return res;
	}
	utils.toArray = toArray;
	function zero2(word) {
		if (word.length === 1) return "0" + word;
		else return word;
	}
	utils.zero2 = zero2;
	function toHex(msg) {
		var res = "";
		for (var i = 0; i < msg.length; i++) res += zero2(msg[i].toString(16));
		return res;
	}
	utils.toHex = toHex;
	utils.encode = function encode(arr, enc) {
		if (enc === "hex") return toHex(arr);
		else return arr;
	};
}));
var require_hmac_drbg = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var hash = require_hash();
	var utils = require_utils();
	var assert = require_minimalistic_assert();
	function HmacDRBG(options) {
		if (!(this instanceof HmacDRBG)) return new HmacDRBG(options);
		this.hash = options.hash;
		this.predResist = !!options.predResist;
		this.outLen = this.hash.outSize;
		this.minEntropy = options.minEntropy || this.hash.hmacStrength;
		this._reseed = null;
		this.reseedInterval = null;
		this.K = null;
		this.V = null;
		var entropy = utils.toArray(options.entropy, options.entropyEnc || "hex");
		var nonce = utils.toArray(options.nonce, options.nonceEnc || "hex");
		var pers = utils.toArray(options.pers, options.persEnc || "hex");
		assert(entropy.length >= this.minEntropy / 8, "Not enough entropy. Minimum is: " + this.minEntropy + " bits");
		this._init(entropy, nonce, pers);
	}
	module.exports = HmacDRBG;
	HmacDRBG.prototype._init = function init(entropy, nonce, pers) {
		var seed = entropy.concat(nonce).concat(pers);
		this.K = new Array(this.outLen / 8);
		this.V = new Array(this.outLen / 8);
		for (var i = 0; i < this.V.length; i++) {
			this.K[i] = 0;
			this.V[i] = 1;
		}
		this._update(seed);
		this._reseed = 1;
		this.reseedInterval = 281474976710656;
	};
	HmacDRBG.prototype._hmac = function hmac() {
		return new hash.hmac(this.hash, this.K);
	};
	HmacDRBG.prototype._update = function update(seed) {
		var kmac = this._hmac().update(this.V).update([0]);
		if (seed) kmac = kmac.update(seed);
		this.K = kmac.digest();
		this.V = this._hmac().update(this.V).digest();
		if (!seed) return;
		this.K = this._hmac().update(this.V).update([1]).update(seed).digest();
		this.V = this._hmac().update(this.V).digest();
	};
	HmacDRBG.prototype.reseed = function reseed(entropy, entropyEnc, add, addEnc) {
		if (typeof entropyEnc !== "string") {
			addEnc = add;
			add = entropyEnc;
			entropyEnc = null;
		}
		entropy = utils.toArray(entropy, entropyEnc);
		add = utils.toArray(add, addEnc);
		assert(entropy.length >= this.minEntropy / 8, "Not enough entropy. Minimum is: " + this.minEntropy + " bits");
		this._update(entropy.concat(add || []));
		this._reseed = 1;
	};
	HmacDRBG.prototype.generate = function generate(len, enc, add, addEnc) {
		if (this._reseed > this.reseedInterval) throw new Error("Reseed is required");
		if (typeof enc !== "string") {
			addEnc = add;
			add = enc;
			enc = null;
		}
		if (add) {
			add = utils.toArray(add, addEnc || "hex");
			this._update(add);
		}
		var temp = [];
		while (temp.length < len) {
			this.V = this._hmac().update(this.V).digest();
			temp = temp.concat(this.V);
		}
		var res = temp.slice(0, len);
		this._update(add);
		this._reseed++;
		return utils.encode(res, enc);
	};
}));
export { require_once as C, require_inherits as S, require_ieee754 as T, require_max as _, require_pbkdf2 as a, require_isarray as b, require_has_property_descriptors as c, require_hasown as d, require_has_symbols as f, require_min as g, require_pow as h, require_minimalistic_assert as i, require_possible_typed_array_names as l, require_round as m, require_utils as n, require_is_typed_array as o, require_sign as p, require_hash as r, require_shams as s, require_hmac_drbg as t, require_is_callable as u, require_floor as v, require_lodash_chunk as w, require_lib as x, require_abs as y };
