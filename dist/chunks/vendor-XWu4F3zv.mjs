import { n as __esmMin } from "./rolldown-runtime-TCK6c26A.mjs";
import { D as utf8ToBytes, w as init_utils } from "./vendor-DT7oUrxM.mjs";
import { C as hexToBytes, D as isPosBig, E as isBytes, M as randomBytes, N as validateObject, O as notImplemented, S as equalBytes, T as init_utils$1, _ as bytesToNumberBE, a as abignumber, b as copyBytes, c as afunction, d as asafenumber, g as bytesToHex, h as bitMask, i as aarray, j as numberToHexUnpadded, o as abool, p as astring, r as aInRange, s as abytes, u as aobject, v as bytesToNumberLE, w as inRange, y as concatBytes } from "./vendor-DsDKH1n1.mjs";
import { C as validateField, _ as getMinHashLength, b as mapHashToField, h as FpLegendre, m as FpInvertBatch, p as Field, v as init_modular } from "./vendor-DjRzc-8r.mjs";
/*! noble-curves - MIT License (c) 2022 Paul Miller (paulmillr.com) */
/**
* Validates the static surface of a point constructor.
* This is only a cheap sanity check for the constructor hooks and fields consumed by generic
* factories; it does not certify `BASE`/`ZERO` semantics or prove the curve implementation itself.
* @param Point - Runtime point constructor.
* @throws On missing constructor hooks or malformed field metadata. {@link TypeError}
* @example
* Check that one point constructor exposes the static hooks generic helpers need.
*
* ```ts
* import { ed25519 } from '@noble/curves/ed25519.js';
* import { validatePointCons } from '@noble/curves/abstract/curve.js';
* validatePointCons(ed25519.Point);
* ```
*/
function validatePointCons(Point) {
	const pc = Point;
	if (typeof pc !== "function") throw new TypeError("\"Point\" expected constructor, got type=" + typeof Point);
	afunction(pc.fromAffine, "Point.fromAffine");
	afunction(pc.fromBytes, "Point.fromBytes");
	afunction(pc.fromHex, "Point.fromHex");
	aobject(pc.BASE, "Point.BASE");
	aobject(pc.ZERO, "Point.ZERO");
	validateField(pc.Fp);
	validateField(pc.Fn);
}
/**
* Takes a bunch of Projective Points but executes only one
* inversion on all of them. Inversion is very slow operation,
* so this improves performance massively.
* Optimization: converts a list of projective points to a list of identical points with Z=1.
* Input points are left unchanged; the normalized points are returned as fresh instances.
* @param c - Point constructor.
* @param points - Projective points.
* @returns Fresh projective points reconstructed from normalized affine coordinates.
* @example
* Batch-normalize projective points with a single shared inversion.
*
* ```ts
* import { normalizeZ } from '@noble/curves/abstract/curve.js';
* import { p256 } from '@noble/curves/nist.js';
* const points = normalizeZ(p256.Point, [p256.Point.BASE, p256.Point.BASE.double()]);
* ```
*/
function normalizeZ(c, points) {
	validatePointCons(c);
	validateMSMPoints(points, c);
	const invertedZs = FpInvertBatch(c.Fp, points.map((p) => p.Z));
	return points.map((p, i) => c.fromAffine(p.toAffine(invertedZs[i])));
}
function validateW(W, bits, min = 1) {
	if (!Number.isSafeInteger(W) || W < min || W > bits) throw new Error("invalid window size, expected [" + min + ".." + bits + "], got W=" + W);
}
function validateTableBytes(numPoints, fpBytes) {
	const bytes = numPoints * (4 * fpBytes + 128);
	if (bytes > TABLE_BYTES_MAX) throw new Error("invalid window size: table would need ~" + Math.ceil(bytes / 2 ** 20) + " MiB, max " + TABLE_BYTES_MAX / 2 ** 20 + " MiB");
}
/**
* Probes an RNG once, at construction time: returns `undefined` when it is unavailable —
* throws or returns malformed bytes — so callers can downgrade to their unblinded /
* deterministic constant-time fallback. Blinding is defense-in-depth (DPA/template
* hardening), not a correctness or key-secrecy requirement, so availability-based
* downgrade is acceptable.
*
* The downgrade decision is deliberately static. After a successful probe the RNG becomes
* part of the trusted contract: later misbehavior must fail closed in per-call validation
* (throw), never downgrade — a dynamic fallback would let a tampered RNG silently strip
* blinding on demand. A probe can only ever classify broken environments, not adversarial
* RNGs: a stateful RNG can always behave while probed and misbehave later.
* @param randomBytes - RNG to probe, or `undefined` when the environment provides none.
* @param length - Byte length requested from the probe call.
* @returns The RNG when the probe produced `length` valid bytes; `undefined` otherwise.
* @example
* Probe an RNG once before enabling scalar blinding.
*
* ```ts
* import { probeRandomBytes } from '@noble/curves/abstract/curve.js';
* import { randomBytes } from '@noble/hashes/utils.js';
* const rng = probeRandomBytes(randomBytes, 16);
* ```
*/
function probeRandomBytes(randomBytes, length) {
	if (randomBytes === void 0) return void 0;
	afunction(randomBytes, "randomBytes");
	try {
		const probe = randomBytes(length);
		if (!isBytes(probe) || probe.length !== length) return void 0;
	} catch {
		return;
	}
	return randomBytes;
}
function validateMSMPoints(points, c) {
	aarray(points, "points");
	points.forEach((p, i) => {
		if (!(p instanceof c)) throw new Error("invalid point at index " + i);
	});
}
function validateMSMScalars(scalars, field, maxScalar) {
	if (!Array.isArray(scalars)) throw new Error("array of scalars expected");
	scalars.forEach((s, i) => {
		if (!(maxScalar === void 0 ? field.isValid(s) : isPosBig(s) && s < maxScalar)) throw new Error("invalid scalar at index " + i);
	});
}
function getWindowSize(P) {
	return pointWindowSizes.get(P) || 1;
}
/** Table of odd multiples [1P, 3P, ..., (2⋅size−1)P]; width-W wNAF uses size = 2^(W−2). */
function oddMultiples(p, size) {
	const dbl = p.double();
	const t = [p];
	for (let j = 1; j < size; j++) t.push(t[j - 1].add(dbl));
	return t;
}
/**
* Width-W wNAF signed-digit recoding (W >= 2), LSB-first: digits are 0 or odd with
* |digit| < 2^(W−1); nonzero density ~1/(W+1) (a nonzero digit is followed by W−1 zeros).
*/
function wnafDigits(n, W) {
	const size = 2 ** W;
	const half = size / 2;
	const mask = BigInt(size - 1);
	const d = [];
	while (n > _0n$2) {
		let w = 0;
		if (n & _1n$1) {
			w = Number(n & mask);
			if (w >= half) w -= size;
			n -= BigInt(w);
		}
		d.push(w);
		n >>= _1n$1;
	}
	return d;
}
/**
* Fixed-position signed-window recoding for precomputed wNAF: `n = Σ digits[w]⋅2^(w⋅W)` with
* digits in `[−2^(W−1)+1, 2^(W−1)]`. Digit count is fixed by `windows` (callers reserve one
* extra window for the final carry), so recoding length does not depend on the scalar.
*/
function signedWindowDigits(n, W, windows) {
	const size = 2 ** W;
	const half = size / 2;
	const mask = BigInt(size - 1);
	const shiftBy = BigInt(W);
	const d = [];
	for (let w = 0; w < windows; w++) {
		let v = Number(n & mask);
		n >>= shiftBy;
		if (v > half) {
			v -= size;
			n += _1n$1;
		}
		d.push(v);
	}
	if (n !== _0n$2) throw new Error("invalid wnaf");
	return d;
}
/**
* Shared vartime walk over per-scalar wNAF digit streams: one doubling of a single shared
* accumulator per bit position of the longest recoding, one signed table addition per
* nonzero digit. `tables[i]` must hold the odd multiples of the i-th point.
*/
function wnafWalk(zero, tables, digits) {
	let max = 0;
	for (const d of digits) max = Math.max(max, d.length);
	let acc = zero;
	for (let bit = max - 1; bit >= 0; bit--) {
		if (bit !== max - 1) acc = acc.double();
		for (let i = 0; i < digits.length; i++) {
			const w = digits[i][bit];
			if (w) {
				const item = tables[i][Math.abs(w) - 1 >> 1];
				acc = acc.add(w < 0 ? item.negate() : item);
			}
		}
	}
	return acc;
}
/**
* Combined multi-scalar multiplication `Σ scalars[i]⋅points[i]` via interleaved width-4 wNAF
* (Strauss–Shamir). Every input gets its own table of odd multiples `[1P, 3P, 5P, 7P]` and
* signed-digit recoding, but all walks share one doubling chain, so total cost is
* `~bits` doublings + `L⋅bits/5` additions instead of `L⋅bits` doublings for separate
* multiplications. Intended for the 2-4 point shapes of signature verification
* (`R = u1⋅G + u2⋅P`); use {@link pippenger} for larger batches.
*
* Not constant-time: only for public inputs. Scalars must satisfy `0 <= s < Fn.ORDER`;
* fold negative signs into the points before calling.
* @param c - Point constructor.
* @param points - Array of curve points.
* @param scalars - Array of non-negative scalars, same length as points.
* @param allowOversized - Replace the `s < Fn.ORDER` scalar check with a `Fn.ORDER^4` DoS cap.
*   Off by default. For scalars that must NOT be reduced mod ORDER: torsion checks
*   (`Fn.ORDER⋅P ≟ O`) and cofactor-clearing multiples. Walk length grows with `bitLen(s)`.
* @returns Combined multiplication result; identity for empty input.
* @throws If the point set or scalar set is invalid. {@link Error}
* @example
* Combined multi-scalar multiplication via Strauss–Shamir.
*
* ```ts
* import { mulAddUnsafe } from '@noble/curves/abstract/curve.js';
* import { p256 } from '@noble/curves/nist.js';
* const G = p256.Point.BASE;
* const R = mulAddUnsafe(p256.Point, [G, G.double()], [2n, 3n]); // 2⋅G + 3⋅(2⋅G)
* ```
*/
function mulAddUnsafe(c, points, scalars, allowOversized = false) {
	validatePointCons(c);
	validateMSMPoints(points, c);
	abool(allowOversized, "allowOversized");
	validateMSMScalars(scalars, c.Fn, allowOversized ? c.Fn.ORDER ** _4n$1 : void 0);
	if (points.length !== scalars.length) throw new Error("arrays of points and scalars must have equal length");
	const tables = points.map((p) => oddMultiples(p, 4));
	const digits = scalars.map((n) => wnafDigits(n, 4));
	return wnafWalk(c.ZERO, tables, digits);
}
function createField(order, field, isLE) {
	if (field) {
		if (field.ORDER !== order) throw new Error("Field.ORDER must match order: Fp == p, Fn == n");
		validateField(field);
		return field;
	} else return Field(order, { isLE });
}
/**
* Validates basic CURVE shape and field membership, then creates fields.
* This does not prove that the generator is on-curve, that subgroup/order data are consistent, or
* that the curve equation itself is otherwise sane.
* @param type - Curve family.
* @param CURVE - Curve parameters.
* @param curveOpts - Optional field overrides. See {@link FpFn}:
*   - `Fp` (optional): Optional base-field override.
*   - `Fn` (optional): Optional scalar-field override.
* @param FpFnLE - Whether field encoding is little-endian.
* @returns Frozen curve parameters and fields.
* @throws If the curve parameters or field overrides are invalid. {@link Error}
* @example
* Build curve fields from raw constants before constructing a curve instance.
*
* ```ts
* const curve = createCurveFields('weierstrass', {
*   p: 17n,
*   n: 19n,
*   h: 1n,
*   a: 2n,
*   b: 2n,
*   Gx: 5n,
*   Gy: 1n,
* });
* ```
*/
function createCurveFields(type, CURVE, curveOpts = {}, FpFnLE) {
	if (type !== "weierstrass" && type !== "edwards") throw new Error("expected curve type \"weierstrass\" or \"edwards\"");
	if (FpFnLE === void 0) FpFnLE = type === "edwards";
	if (!CURVE || typeof CURVE !== "object") throw new Error(`expected valid ${type} CURVE object`);
	validateObject(curveOpts);
	for (const p of [
		"p",
		"n",
		"h"
	]) {
		const val = CURVE[p];
		if (!(isPosBig(val) && val !== _0n$2)) throw new Error(`CURVE.${p} must be positive bigint`);
	}
	const Fp = createField(CURVE.p, curveOpts.Fp, FpFnLE);
	const Fn = createField(CURVE.n, curveOpts.Fn, FpFnLE);
	const params = [
		"Gx",
		"Gy",
		"a",
		type === "weierstrass" ? "b" : "d"
	];
	for (const p of params) if (!Fp.isValid(CURVE[p])) throw new Error(`CURVE.${p} must be valid field element of CURVE.Fp`);
	CURVE = Object.freeze(Object.assign({}, CURVE));
	return {
		CURVE,
		Fp,
		Fn
	};
}
/**
* @param randomSecretKey - Secret-key generator.
* @param getPublicKey - Public-key derivation helper.
* @returns Keypair generator.
* @example
* Build a `keygen()` helper from existing secret-key and public-key primitives.
*
* ```ts
* import { createKeygen } from '@noble/curves/abstract/curve.js';
* import { p256 } from '@noble/curves/nist.js';
* const keygen = createKeygen(p256.utils.randomSecretKey, p256.getPublicKey);
* const pair = keygen();
* ```
*/
function createKeygen(randomSecretKey, getPublicKey) {
	return function keygen(seed) {
		const secretKey = randomSecretKey(seed);
		return {
			secretKey,
			publicKey: getPublicKey(secretKey)
		};
	};
}
var _0n$2, _1n$1, _4n$1, BLIND_BYTES, BLIND_BITS, FW_WINDOW, TABLE_BYTES_MAX, pointWindowSizes, ScalarMultiplier;
var init_curve = __esmMin((() => {
	init_utils$1();
	init_modular();
	_0n$2 = /* @__PURE__ */ BigInt(0);
	_1n$1 = /* @__PURE__ */ BigInt(1);
	_4n$1 = /* @__PURE__ */ BigInt(4);
	BLIND_BYTES = 16;
	BLIND_BITS = 128;
	FW_WINDOW = 5;
	TABLE_BYTES_MAX = /* @__PURE__ */ (() => 2 ** 31)();
	pointWindowSizes = /* @__PURE__ */ new WeakMap();
	ScalarMultiplier = class {
		Point;
		BASE;
		ZERO;
		randomBytes;
		wnafPrecomputes = /* @__PURE__ */ new WeakMap();
		baseCanBeBlinded;
		bits;
		constructor(Point, randomBytes) {
			validatePointCons(Point);
			this.randomBytes = probeRandomBytes(randomBytes, BLIND_BYTES);
			this.Point = Point;
			this.BASE = Point.BASE;
			this.ZERO = Point.ZERO;
			this.bits = Point.Fn.BITS;
		}
		/**
		* Creates a signed fixed-window wNAF precomputation table: for every window w, the
		* multiples `[1..2^(W−1)]⋅2^(w⋅W)⋅P`, flattened. All doublings are baked into the table,
		* so cached multiplication is additions-only. `windows = ceil(bits/W) + 1`: the extra
		* window absorbs the final carry of signed-digit recoding.
		* For a 256-bit curve and W=6, the table is 44⋅32 = 1408 points.
		* @param point - Point instance
		* @param W - window size
		* @param bits - scalar bitlength the table must cover
		*/
		buildWnafTable(point, W, bits) {
			const windows = Math.ceil(bits / W) + 1;
			const half = 2 ** (W - 1);
			const comp = [];
			let base = point;
			for (let w = 0; w < windows; w++) {
				let acc = base;
				for (let i = 0; i < half; i++) {
					comp.push(acc);
					acc = acc.add(base);
				}
				base = comp[comp.length - 1].double();
			}
			return {
				W,
				bits,
				windows,
				comp
			};
		}
		/**
		* Implements ec multiplication using precomputed signed fixed-window wNAF tables.
		* Constant-time: fixed window count with one table addition per window — zero digits feed
		* the fake accumulator — and no doublings; the lookup scans the whole window slice.
		* Scalar bounds are validated by the public entry points ({@link ScalarMultiplier.mulCT},
		* {@link ScalarMultiplier.mulCTBlinded}, {@link ScalarMultiplier.mulUnsafe});
		* signedWindowDigits throws if `n` exceeds the table.
		* @returns real and fake (for const-time) points
		*/
		wnafCachedCT(precomputes, n) {
			const { W, windows, comp } = precomputes;
			const half = 2 ** (W - 1);
			const digits = signedWindowDigits(n, W, windows);
			let p = this.ZERO;
			let f = this.BASE;
			for (let w = 0; w < windows; w++) {
				const digit = digits[w];
				const start = w * half;
				const idx = Math.abs(digit) - 1;
				let sel = comp[start];
				for (let i = 1; i < half; i++) sel = i === idx ? comp[start + i] : sel;
				const neg = sel.negate();
				if (digit === 0) f = f.add(comp[start]);
				else p = p.add(digit < 0 ? neg : sel);
			}
			return {
				p,
				f
			};
		}
		getWnafPrecomputes(W, point, bits, transform) {
			let entries = this.wnafPrecomputes.get(point);
			let comp = entries?.find((entry) => entry.W === W && entry.bits === bits);
			if (!comp) {
				comp = this.buildWnafTable(point, W, bits);
				if (typeof transform === "function") comp = {
					...comp,
					comp: transform(comp.comp)
				};
				if (!entries) {
					entries = [];
					this.wnafPrecomputes.set(point, entries);
				}
				entries.push(comp);
			}
			return comp;
		}
		assertPoint(point) {
			if (!(point instanceof this.Point)) throw new TypeError("\"point\" expected Point instance, got type=" + typeof point);
		}
		validateMulInput(point, scalar) {
			this.assertPoint(point);
			if (!inRange(scalar, _1n$1, this.Point.Fn.ORDER)) throw new Error("invalid scalar");
		}
		runCT(point, n, bits, transform) {
			const W = getWindowSize(point);
			if (W === 1) return this.fixedWindowCT(point, n, bits);
			return this.wnafCachedCT(this.getWnafPrecomputes(W, point, bits, transform), n);
		}
		mulCT(point, scalar, transform) {
			this.validateMulInput(point, scalar);
			return this.runCT(point, scalar, this.bits, transform);
		}
		mulCTBlinded(point, scalar, transform) {
			this.validateMulInput(point, scalar);
			if (this.randomBytes === void 0) throw new Error("randomBytes is required for scalar blinding");
			const bits = this.Point.Fn.BITS + BLIND_BITS;
			const blind = this.randomBytes(BLIND_BYTES);
			if (!isBytes(blind) || blind.length !== BLIND_BYTES) throw new Error("randomBytes returned invalid byte array");
			blind[0] = blind[0] & 63 | 128;
			const n = scalar + bytesToNumberBE(blind) * this.Point.Fn.ORDER;
			return this.runCT(point, n, bits, transform);
		}
		/**
		* Constant-time multiplication `n*point` for an un-precomputed point, via a small fixed window.
		* A cached wNAF table only pays off when reused; a flat 2^FW_WINDOW table (`size-1` adds) is
		* far cheaper to build for a single use. The point-operation sequence is independent of `n`:
		* build the table, then per window exactly FW_WINDOW doublings, a data-oblivious scan over
		* every table entry, and one addition (adds the identity when the window digit is 0 — never
		* skipped).
		*
		* `n` must be `< 2^bits`. Assumes complete addition (adding the identity costs the same as any
		* add), which holds for the Weierstrass/Edwards point types used here. The table is left in
		* projective form (no normalizeZ): normalizing this small a table costs more than the
		* mixed-add savings it would buy for a single multiply.
		* @returns real point `p`; `f` duplicates it only to match {@link wnafCachedCT}'s return shape
		* (this path needs no fake accumulator — its op-count is already scalar-independent).
		*/
		fixedWindowCT(point, n, bits) {
			const W = FW_WINDOW;
			const size = 32;
			const mask = bitMask(W);
			const table = new Array(size);
			table[0] = this.ZERO;
			for (let i = 1; i < size; i++) table[i] = table[i - 1].add(point);
			const windows = Math.ceil(bits / W);
			let acc = this.ZERO;
			for (let window = windows - 1; window >= 0; window--) {
				if (window !== windows - 1) for (let d = 0; d < W; d++) acc = acc.double();
				const digit = Number(n >> BigInt(window * W) & mask);
				let sel = table[0];
				for (let i = 1; i < size; i++) sel = i === digit ? table[i] : sel;
				acc = acc.add(sel);
			}
			return {
				p: acc,
				f: acc
			};
		}
		shouldBlind(point, cofactor) {
			if (this.randomBytes === void 0) return false;
			if (cofactor === _1n$1) return true;
			if (point !== this.BASE) return false;
			if (this.baseCanBeBlinded === void 0) this.baseCanBeBlinded = this.mulUnsafe(this.BASE, this.Point.Fn.ORDER).is0();
			return this.baseCanBeBlinded;
		}
		mulSecret(point, scalar, cofactor, transform) {
			return this.shouldBlind(point, cofactor) ? this.mulCTBlinded(point, scalar, transform) : this.mulCT(point, scalar, transform);
		}
		mulUnsafe(point, scalar, transform) {
			this.assertPoint(point);
			if (!isPosBig(scalar)) throw new Error("invalid scalar");
			const W = getWindowSize(point);
			if (W === 1 || scalar >= this.Point.Fn.ORDER) return mulAddUnsafe(this.Point, [point], [scalar], true);
			const precomputes = this.getWnafPrecomputes(W, point, this.bits, transform);
			return this.wnafCachedCT(precomputes, scalar).p;
		}
		setWindowSize(point, W) {
			this.assertPoint(point);
			validateW(W, this.bits);
			validateTableBytes((Math.ceil((this.bits + BLIND_BITS) / W) + 1) * 2 ** (W - 1), this.Point.Fp.BYTES);
			pointWindowSizes.set(point, W);
			this.wnafPrecomputes.delete(point);
		}
		hasWindowSize(point) {
			return getWindowSize(point) !== 1;
		}
	};
}));
/*! noble-curves - MIT License (c) 2022 Paul Miller (paulmillr.com) */
function isEdValidXY(Fp, CURVE, x, y) {
	const x2 = Fp.sqr(x);
	const y2 = Fp.sqr(y);
	const left = Fp.add(Fp.mul(CURVE.a, x2), y2);
	const right = Fp.add(Fp.ONE, Fp.mul(CURVE.d, Fp.mul(x2, y2)));
	return Fp.eql(left, right);
}
/**
* @param params - Curve parameters. See {@link EdwardsOpts}.
* @param extraOpts - Optional helpers and overrides. See {@link EdwardsExtraOpts}.
* @returns Edwards point constructor. Generator validation here only checks
*   that `(Gx, Gy)` satisfies the affine Edwards equation.
*   RFC 8032 base-point constraints like `B != (0,1)` and `[L]B = 0`
*   are left to the caller's chosen parameters, since eager subgroup
*   validation here adds about 10-15ms to heavyweight imports like ed448.
*   The returned constructor also eagerly marks `Point.BASE` for W=6
*   precompute caching. Some code paths still assume
*   `Fp.BYTES === Fn.BYTES`, so mismatched byte lengths are not fully audited here.
* @throws If the curve parameters or Edwards overrides are invalid. {@link Error}
* @example
* ```ts
* import { edwards } from '@noble/curves/abstract/edwards.js';
* import { jubjub } from '@noble/curves/misc.js';
* // Build a point constructor from explicit curve parameters, then use its base point.
* const Point = edwards(jubjub.Point.CURVE());
* Point.BASE.toHex();
* ```
*/
function edwards(params, extraOpts = {}) {
	validateObject(extraOpts, {}, {}, "extraOpts");
	const opts = extraOpts;
	const validated = createCurveFields("edwards", params, opts, opts.FpFnLE);
	const { Fp, Fn } = validated;
	let CURVE = validated.CURVE;
	const { h: cofactor } = CURVE;
	if (FpLegendre(Fp, CURVE.a) !== 1) throw new Error("edwards: CURVE.a must be a square in Fp for complete addition formulas");
	if (FpLegendre(Fp, CURVE.d) !== -1) throw new Error("edwards: CURVE.d must be a non-square in Fp for complete addition formulas");
	validateObject(opts, {}, {
		uvRatio: "function",
		randomBytes: "function"
	});
	const randomBytes$1 = opts.randomBytes === void 0 ? randomBytes : opts.randomBytes;
	const MASK = _2n << BigInt(Fp.BYTES * 8) - _1n;
	function isOdd(n) {
		if (!Fp.isOdd) throw new Error("Field does not have .isOdd()");
		return Fp.isOdd(n);
	}
	const uvRatio = opts.uvRatio === void 0 ? (u, v) => {
		try {
			return {
				isValid: true,
				value: Fp.sqrt(Fp.div(u, v))
			};
		} catch (e) {
			return {
				isValid: false,
				value: _0n$1
			};
		}
	} : opts.uvRatio;
	if (!isEdValidXY(Fp, CURVE, CURVE.Gx, CURVE.Gy)) throw new Error("bad curve params: generator point");
	const mulA = Fp.eql(CURVE.a, Fp.neg(Fp.ONE)) ? (x) => Fp.neg(x) : Fp.eql(CURVE.a, Fp.ONE) ? (x) => x : (x) => Fp.mul(CURVE.a, x);
	/**
	* Asserts coordinate is valid: 0 <= n < MASK.
	* Coordinates >= Fp.ORDER are allowed for zip215.
	*/
	function acoord(title, n, banZero = false) {
		const min = banZero ? _1n : _0n$1;
		aInRange("coordinate " + title, n, min, MASK);
		return n;
	}
	function aedpoint(other) {
		if (!(other instanceof Point)) throw new Error("EdwardsPoint expected");
	}
	class Point {
		static BASE = new Point(CURVE.Gx, CURVE.Gy, Fp.ONE, Fp.mul(CURVE.Gx, CURVE.Gy));
		static ZERO = new Point(Fp.ZERO, Fp.ONE, Fp.ONE, Fp.ZERO);
		static Fp = Fp;
		static Fn = Fn;
		X;
		Y;
		Z;
		T;
		constructor(X, Y, Z, T) {
			this.X = acoord("x", X);
			this.Y = acoord("y", Y);
			this.Z = acoord("z", Z, true);
			this.T = acoord("t", T);
			Object.freeze(this);
		}
		static CURVE() {
			return CURVE;
		}
		/**
		* Create one extended Edwards point from affine coordinates.
		* Does NOT validate that the point is on-curve or torsion-free.
		* Use `.assertValidity()` on adversarial inputs.
		*/
		static fromAffine(p) {
			if (p instanceof Point) throw new Error("extended point not allowed");
			const { x, y } = p || {};
			acoord("x", x);
			acoord("y", y);
			return new Point(x, y, Fp.ONE, Fp.mul(x, y));
		}
		static fromBytes(bytes, zip215 = false) {
			const len = Fp.BYTES;
			const { a, d } = CURVE;
			bytes = copyBytes(abytes(bytes, len, "point"));
			abool(zip215, "zip215");
			const normed = copyBytes(bytes);
			const lastByte = bytes[len - 1];
			normed[len - 1] = lastByte & -129;
			const y = bytesToNumberLE(normed);
			const max = zip215 ? MASK : Fp.ORDER;
			aInRange("point.y", y, _0n$1, max);
			const y2 = Fp.sqr(y);
			const u = Fp.sub(y2, Fp.ONE);
			const v = Fp.sub(Fp.mulN(d, y2), a);
			let { isValid, value: x } = uvRatio(u, v);
			if (!isValid) throw new Error("bad point: invalid y coordinate");
			const isXOdd = isOdd(x);
			const isLastByteOdd = (lastByte & 128) !== 0;
			if (!zip215 && Fp.is0(x) && isLastByteOdd) throw new Error("bad point: x=0 and x_0=1");
			if (isLastByteOdd !== isXOdd) x = Fp.neg(x);
			return Point.fromAffine({
				x,
				y
			});
		}
		static fromHex(hex, zip215 = false) {
			return Point.fromBytes(hexToBytes(hex), zip215);
		}
		get x() {
			return this.toAffine().x;
		}
		get y() {
			return this.toAffine().y;
		}
		precompute(windowSize = 6, isLazy = true) {
			wnaf.setWindowSize(this, windowSize);
			if (!isLazy) this.multiply(_2n);
			return this;
		}
		assertValidity() {
			const p = this;
			const { a, d } = CURVE;
			if (p.is0()) throw new Error("bad point: ZERO");
			const { X, Y, Z, T } = p;
			const X2 = Fp.sqr(X);
			const Y2 = Fp.sqr(Y);
			const Z2 = Fp.sqr(Z);
			const Z4 = Fp.sqr(Z2);
			const aX2 = Fp.mul(X2, a);
			const left = Fp.mul(Fp.add(aX2, Y2), Z2);
			const right = Fp.add(Z4, Fp.mul(d, Fp.mul(X2, Y2)));
			if (!Fp.eql(left, right)) throw new Error("bad point: equation left != right (1)");
			const XY = Fp.mul(X, Y);
			const ZT = Fp.mul(Z, T);
			if (!Fp.eql(XY, ZT)) throw new Error("bad point: equation left != right (2)");
		}
		equals(other) {
			aedpoint(other);
			const { X: X1, Y: Y1, Z: Z1 } = this;
			const { X: X2, Y: Y2, Z: Z2 } = other;
			const X1Z2 = Fp.mul(X1, Z2);
			const X2Z1 = Fp.mul(X2, Z1);
			const Y1Z2 = Fp.mul(Y1, Z2);
			const Y2Z1 = Fp.mul(Y2, Z1);
			return Fp.eql(X1Z2, X2Z1) && Fp.eql(Y1Z2, Y2Z1);
		}
		is0() {
			return this.equals(Point.ZERO);
		}
		negate() {
			return new Point(Fp.neg(this.X), this.Y, this.Z, Fp.neg(this.T));
		}
		double() {
			const { X: X1, Y: Y1, Z: Z1 } = this;
			const A = Fp.sqr(X1);
			const B = Fp.sqr(Y1);
			const C = Fp.mul(Fp.sqr(Z1), _2n);
			const D = mulA(A);
			const x1y1 = Fp.addN(X1, Y1);
			const E = Fp.sub(Fp.subN(Fp.sqr(x1y1), A), B);
			const G = Fp.addN(D, B);
			const F = Fp.subN(G, C);
			const H = Fp.subN(D, B);
			const X3 = Fp.mul(E, F);
			const Y3 = Fp.mul(G, H);
			const T3 = Fp.mul(E, H);
			const Z3 = Fp.mul(F, G);
			return new Point(X3, Y3, Z3, T3);
		}
		add(other) {
			aedpoint(other);
			const { d } = CURVE;
			const { X: X1, Y: Y1, Z: Z1, T: T1 } = this;
			const { X: X2, Y: Y2, Z: Z2, T: T2 } = other;
			const A = Fp.mul(X1, X2);
			const B = Fp.mul(Y1, Y2);
			const C = Fp.mul(Fp.mulN(T1, d), T2);
			const D = Fp.mul(Z1, Z2);
			const E = Fp.sub(Fp.subN(Fp.mulN(Fp.addN(X1, Y1), Fp.addN(X2, Y2)), A), B);
			const F = Fp.subN(D, C);
			const G = Fp.addN(D, C);
			const H = Fp.sub(B, mulA(A));
			const X3 = Fp.mul(E, F);
			const Y3 = Fp.mul(G, H);
			const T3 = Fp.mul(E, H);
			const Z3 = Fp.mul(F, G);
			return new Point(X3, Y3, Z3, T3);
		}
		subtract(other) {
			aedpoint(other);
			return this.add(other.negate());
		}
		multiply(scalar) {
			if (!Fn.isValidNot0(scalar)) throw new RangeError("invalid scalar: expected 1 <= sc < curve.n");
			const { p, f } = wnaf.mulSecret(this, scalar, cofactor, normalize);
			return normalize([p, f])[0];
		}
		multiplyUnsafe(scalar) {
			if (!Fn.isValid(scalar)) throw new RangeError("invalid scalar: expected 0 <= sc < curve.n");
			if (scalar === _0n$1) return Point.ZERO;
			if (this.is0() || scalar === _1n) return this;
			return wnaf.mulUnsafe(this, scalar, normalize);
		}
		isSmallOrder() {
			return this.clearCofactor().is0();
		}
		isTorsionFree() {
			return wnaf.mulUnsafe(this, CURVE.n).is0();
		}
		toAffine(invertedZ) {
			const p = this;
			let iz = invertedZ;
			if (iz != null && typeof iz !== "bigint") throw new TypeError("\"invertedZ\" expected bigint, got type=" + typeof iz);
			const { X, Y, Z } = p;
			const is0 = p.is0();
			if (iz == null) iz = is0 ? Fp.create(_8n) : Fp.inv(Z);
			const x = Fp.mul(X, iz);
			const y = Fp.mul(Y, iz);
			const zz = Fp.mul(Z, iz);
			if (is0) return {
				x: Fp.ZERO,
				y: Fp.ONE
			};
			if (!Fp.eql(zz, Fp.ONE)) throw new Error("invZ was invalid");
			return {
				x,
				y
			};
		}
		clearCofactor() {
			if (cofactor === _1n) return this;
			if (cofactor === _2n) return this.double();
			if (cofactor === _4n) return this.double().double();
			if (cofactor === _8n) return this.double().double().double();
			return this.multiplyUnsafe(cofactor);
		}
		toBytes() {
			const { x, y } = this.toAffine();
			const bytes = Fp.toBytes(y);
			bytes[bytes.length - 1] |= isOdd(x) ? 128 : 0;
			return bytes;
		}
		toHex() {
			return bytesToHex(this.toBytes());
		}
		toString() {
			return `<Point ${this.is0() ? "ZERO" : this.toHex()}>`;
		}
	}
	const normalize = (points) => normalizeZ(Point, points);
	const wnaf = new ScalarMultiplier(Point, randomBytes$1);
	if (wnaf.bits >= 6) Point.BASE.precompute(6);
	Object.freeze(Point.prototype);
	Object.freeze(Point);
	return Point;
}
/**
* Initializes EdDSA signatures over given Edwards curve.
* @param Point - Edwards point constructor.
* @param cHash - Hash function.
* @param eddsaOpts - Optional signature helpers. See {@link EdDSAOpts}.
* @returns EdDSA helper namespace.
* @throws If the hash function, options, or derived point operations are invalid. {@link Error}
* @example
* Initializes EdDSA signatures over given Edwards curve.
*
* ```ts
* import { eddsa } from '@noble/curves/abstract/edwards.js';
* import { jubjub } from '@noble/curves/misc.js';
* import { sha512 } from '@noble/hashes/sha2.js';
* const sigs = eddsa(jubjub.Point, sha512);
* const { secretKey, publicKey } = sigs.keygen();
* const msg = new TextEncoder().encode('hello noble');
* const sig = sigs.sign(msg, secretKey);
* const isValid = sigs.verify(sig, msg, publicKey);
* ```
*/
function eddsa(Point, cHash, eddsaOpts = {}) {
	validatePointCons(Point);
	if (typeof cHash !== "function") throw new Error("\"hash\" function param is required");
	const hash = cHash;
	const opts = eddsaOpts;
	validateObject(opts, {}, {
		adjustScalarBytes: "function",
		randomBytes: "function",
		domain: "function",
		prehash: "function",
		zip215: "boolean",
		mapToCurve: "function",
		toMontgomery: "function",
		toMontgomerySecret: "function"
	});
	const { prehash } = opts;
	const { BASE, Fp, Fn } = Point;
	const outputLen = hash.outputLen;
	const expectedLen = 2 * Fp.BYTES;
	if (outputLen !== void 0) {
		asafenumber(outputLen, "hash.outputLen");
		if (outputLen !== expectedLen) throw new Error(`hash.outputLen must be ${expectedLen}, got ${outputLen}`);
	}
	const randomBytes$2 = opts.randomBytes === void 0 ? randomBytes : opts.randomBytes;
	const toMontgomery = opts.toMontgomery;
	const toMontgomerySecret = opts.toMontgomerySecret;
	const adjustScalarBytes = opts.adjustScalarBytes === void 0 ? (bytes) => bytes : opts.adjustScalarBytes;
	const domain = opts.domain === void 0 ? (data, ctx, phflag) => {
		abool(phflag, "phflag");
		if (ctx.length || phflag) throw new Error("Contexts/pre-hash are not supported");
		return data;
	} : opts.domain;
	function modN_LE(hash) {
		return Fn.create(bytesToNumberLE(hash));
	}
	function getPrivateScalar(key) {
		const len = lengths.secretKey;
		abytes(key, lengths.secretKey, "secretKey");
		const hashed = abytes(hash(key), 2 * len, "hashedSecretKey");
		const head = adjustScalarBytes(hashed.slice(0, len));
		return {
			head,
			prefix: hashed.slice(len, 2 * len),
			scalar: modN_LE(head)
		};
	}
	/** Convenience method that creates public key from scalar. RFC8032 5.1.5
	* Also exposes the derived scalar/prefix tuple and point form reused by sign().
	*/
	function getExtendedPublicKey(secretKey) {
		const { head, prefix, scalar } = getPrivateScalar(secretKey);
		const point = BASE.multiply(scalar);
		return {
			head,
			prefix,
			scalar,
			point,
			pointBytes: point.toBytes()
		};
	}
	/** Calculates EdDSA pub key. RFC8032 5.1.5. */
	function getPublicKey(secretKey) {
		return getExtendedPublicKey(secretKey).pointBytes;
	}
	function hashDomainToScalar(context = Uint8Array.of(), ...msgs) {
		const msg = concatBytes(...msgs);
		return modN_LE(hash(domain(msg, abytes(context, void 0, "context"), !!prehash)));
	}
	/** Signs message with secret key. RFC8032 5.1.6 */
	function sign(msg, secretKey, options = {}) {
		validateObject(options, {}, {}, "options");
		msg = copyBytes(abytes(msg, void 0, "message"));
		if (prehash) msg = prehash(msg);
		const { prefix, scalar, pointBytes } = getExtendedPublicKey(secretKey);
		const r = hashDomainToScalar(options.context, prefix, msg);
		const R = BASE.multiply(r).toBytes();
		const k = hashDomainToScalar(options.context, R, pointBytes, msg);
		const s = Fn.create(r + k * scalar);
		if (!Fn.isValid(s)) throw new Error("sign failed: invalid s");
		const rs = concatBytes(R, Fn.toBytes(s));
		return abytes(rs, lengths.signature, "result");
	}
	const verifyOpts = { zip215: opts.zip215 };
	/**
	* Verifies EdDSA signature against message and public key. RFC 8032 §§5.1.7 and 5.2.7.
	* A cofactored verification equation is checked.
	*/
	function verify(sig, msg, publicKey, options = verifyOpts) {
		validateObject(options);
		const { context } = options;
		const zip215 = options.zip215 === void 0 ? !!verifyOpts.zip215 : options.zip215;
		const len = lengths.signature;
		sig = abytes(sig, len, "signature");
		msg = abytes(msg, void 0, "message");
		publicKey = abytes(publicKey, lengths.publicKey, "publicKey");
		if (zip215 !== void 0) abool(zip215, "zip215");
		if (prehash) msg = prehash(msg);
		const mid = len / 2;
		const r = sig.subarray(0, mid);
		const s = bytesToNumberLE(sig.subarray(mid, len));
		let A, R, SB;
		try {
			A = Point.fromBytes(publicKey, zip215);
			R = Point.fromBytes(r, zip215);
			SB = BASE.multiplyUnsafe(s);
		} catch (error) {
			return false;
		}
		if (!zip215 && A.isSmallOrder()) return false;
		const k = hashDomainToScalar(context, r, publicKey, msg);
		return R.add(A.multiplyUnsafe(k)).subtract(SB).clearCofactor().is0();
	}
	const _size = Fp.BYTES;
	const lengths = {
		secretKey: _size,
		publicKey: _size,
		signature: 2 * _size,
		seed: _size
	};
	function randomSecretKey(seed) {
		seed = seed === void 0 ? randomBytes$2(lengths.seed) : seed;
		return abytes(seed, lengths.seed, "seed");
	}
	function isValidSecretKey(key) {
		return isBytes(key) && key.length === lengths.secretKey;
	}
	function isValidPublicKey(key, zip215) {
		try {
			return !!Point.fromBytes(key, zip215 === void 0 ? verifyOpts.zip215 : zip215);
		} catch (error) {
			return false;
		}
	}
	const utils = {
		getExtendedPublicKey,
		randomSecretKey,
		isValidSecretKey,
		isValidPublicKey,
		/** Converts an Edwards public key to a companion Montgomery public key. */
		toMontgomery(publicKey) {
			if (toMontgomery === void 0) throw new Error("Montgomery conversion is not supported for this curve");
			return toMontgomery(Point.fromBytes(publicKey));
		},
		toMontgomerySecret(secretKey) {
			if (toMontgomerySecret === void 0) throw new Error("Montgomery conversion is not supported for this curve");
			return toMontgomerySecret(secretKey);
		}
	};
	Object.freeze(lengths);
	Object.freeze(utils);
	return Object.freeze({
		keygen: createKeygen(randomSecretKey, getPublicKey),
		getPublicKey,
		sign,
		verify,
		utils,
		Point,
		lengths
	});
}
var _0n$1, _1n, _2n, _4n, _8n, PrimeEdwardsPoint;
var init_edwards = __esmMin((() => {
	init_utils$1();
	init_curve();
	init_modular();
	_0n$1 = /* @__PURE__ */ BigInt(0);
	_1n = /* @__PURE__ */ BigInt(1);
	_2n = /* @__PURE__ */ BigInt(2);
	_4n = /* @__PURE__ */ BigInt(4);
	_8n = /* @__PURE__ */ BigInt(8);
	PrimeEdwardsPoint = class {
		static BASE;
		static ZERO;
		static Fp;
		static Fn;
		ep;
		/**
		* Wrap one internal Edwards representative directly.
		* This is not a canonical encoding boundary: alternate Edwards
		* representatives may still describe the same abstract wrapper element.
		*/
		constructor(ep) {
			this.ep = ep;
		}
		static fromBytes(_bytes) {
			notImplemented();
		}
		static fromHex(_hex) {
			notImplemented();
		}
		get x() {
			return this.toAffine().x;
		}
		get y() {
			return this.toAffine().y;
		}
		clearCofactor() {
			return this;
		}
		assertValidity() {
			this.ep.assertValidity();
		}
		/**
		* Return affine coordinates of the current internal Edwards representative.
		* This is a convenience helper, not a canonical Ristretto/Decaf encoding.
		* Equal abstract elements may expose different `x` / `y`; use
		* `toBytes()` / `fromBytes()` for canonical roundtrips.
		*/
		toAffine(invertedZ) {
			return this.ep.toAffine(invertedZ);
		}
		toHex() {
			return bytesToHex(this.toBytes());
		}
		toString() {
			return this.toHex();
		}
		isTorsionFree() {
			return true;
		}
		isSmallOrder() {
			return false;
		}
		add(other) {
			this.assertSame(other);
			return this.init(this.ep.add(other.ep));
		}
		subtract(other) {
			this.assertSame(other);
			return this.init(this.ep.subtract(other.ep));
		}
		multiply(scalar) {
			return this.init(this.ep.multiply(scalar));
		}
		multiplyUnsafe(scalar) {
			return this.init(this.ep.multiplyUnsafe(scalar));
		}
		double() {
			return this.init(this.ep.double());
		}
		negate() {
			return this.init(this.ep.negate());
		}
		precompute(windowSize, isLazy) {
			this.ep.precompute(windowSize, isLazy);
			return this;
		}
	};
}));
function checkU32(n, title = "n") {
	if (typeof n !== "number") throw new TypeError(`wrong u32 integer "${title}": expected number, got type=${typeof n}`);
	if (!Number.isSafeInteger(n) || n < 0 || n > 4294967295) throw new RangeError(`wrong u32 integer "${title}": expected 0..4294967295, got ${n}`);
	return n;
}
/**
* Checks if integer is in form of `1 << X`.
* @param x - Integer to inspect.
* @returns `true` when the value is a power of two.
* @example
* Validate that an FFT size is a power of two.
*
* ```ts
* isPowerOfTwo(8);
* ```
*/
function isPowerOfTwo(x) {
	checkU32(x, "x");
	return (x & x - 1) === 0 && x !== 0;
}
/**
* @param n - Input value.
* @returns Next power of two within the u32/array-length domain.
* @throws If `n` is not a valid unsigned 32-bit integer. {@link Error}
* @example
* Round an integer up to the FFT size it needs.
*
* ```ts
* nextPowerOfTwo(9);
* ```
*/
function nextPowerOfTwo(n) {
	checkU32(n);
	if (n <= 1) return 1;
	if (n > 2147483648) throw new Error("nextPowerOfTwo overflow: result does not fit u32");
	return 1 << log2(n - 1) + 1 >>> 0;
}
/**
* Similar to `bitLen(x)-1` but much faster for small integers, like indices.
* @param n - Input value.
* @returns Base-2 logarithm. For `n = 0`, the current implementation returns `-1`.
* @example
* Compute the radix-2 stage count for one transform size.
*
* ```ts
* log2(8);
* ```
*/
function log2(n) {
	checkU32(n);
	return 31 - Math.clz32(n);
}
function poly(field, roots, create, fft, length) {
	validateField(field);
	const F = field;
	const _create = create || ((len, elm) => new Array(len).fill(elm ?? F.ZERO));
	const isPoly = (x) => {
		if (Array.isArray(x)) return true;
		if (!ArrayBuffer.isView(x)) return false;
		const v = x;
		return typeof v.length === "number" && typeof v.slice === "function" && typeof v[Symbol.iterator] === "function";
	};
	const checkPoly = (title, value) => {
		if (!isPoly(value)) throw new TypeError(`"${title}" expected polynomial, got type=${typeof value}`);
	};
	const checkLength = (a, b) => {
		checkPoly("a", a);
		const L = a.length;
		if (b !== void 0) {
			checkPoly("b", b);
			if (b.length !== L) throw new Error(`poly: mismatched lengths ${L} vs ${b.length}`);
		}
		if (length !== void 0 && L !== length) throw new Error(`poly: expected fixed length ${length}, got ${L}`);
		return L;
	};
	function findOmegaIndex(x, n, brp = false, weights) {
		if (!isPowerOfTwo(n)) throw new Error("poly.lagrange: expected power of two length, got " + n);
		const omega = weights || (brp ? roots.brp(log2(n)) : roots.roots(log2(n)));
		for (let i = 0; i < n; i++) if (F.eql(x, omega[i])) return i;
		return -1;
	}
	return {
		roots,
		create: _create,
		length,
		extend: (a, len) => {
			checkLength(a);
			const out = _create(len, F.ZERO);
			for (let i = 0; i < Math.min(a.length, len); i++) out[i] = a[i];
			return out;
		},
		degree: (a) => {
			checkLength(a);
			for (let i = a.length - 1; i >= 0; i--) if (!F.is0(a[i])) return i;
			return -1;
		},
		add: (a, b) => {
			const len = checkLength(a, b);
			const out = _create(len);
			for (let i = 0; i < len; i++) out[i] = F.add(a[i], b[i]);
			return out;
		},
		sub: (a, b) => {
			const len = checkLength(a, b);
			const out = _create(len);
			for (let i = 0; i < len; i++) out[i] = F.sub(a[i], b[i]);
			return out;
		},
		dot: (a, b) => {
			const len = checkLength(a, b);
			const out = _create(len);
			for (let i = 0; i < len; i++) out[i] = F.mul(a[i], b[i]);
			return out;
		},
		mul: (a, b) => {
			if (isPoly(b)) {
				const len = checkLength(a, b);
				if (fft) {
					const A = fft.direct(a, false, true);
					const B = fft.direct(b, false, true);
					for (let i = 0; i < A.length; i++) A[i] = F.mul(A[i], B[i]);
					return fft.inverse(A, true, false);
				} else {
					const res = _create(len);
					for (let i = 0; i < len; i++) for (let j = 0; j < len; j++) {
						const k = (i + j) % len;
						res[k] = F.add(res[k], F.mul(a[i], b[j]));
					}
					return res;
				}
			} else {
				const out = _create(checkLength(a));
				for (let i = 0; i < out.length; i++) out[i] = F.mul(a[i], b);
				return out;
			}
		},
		convolve(a, b) {
			checkPoly("a", a);
			checkPoly("b", b);
			const len = nextPowerOfTwo(a.length + b.length - 1);
			return this.mul(this.extend(a, len), this.extend(b, len));
		},
		shift(p, factor) {
			checkPoly("p", p);
			const out = _create(p.length);
			if (length !== void 0 && p.length !== length) throw new Error(`poly: expected fixed length ${length}, got ${p.length}`);
			if (!p.length) return out;
			out[0] = p[0];
			for (let i = 1, power = F.ONE; i < p.length; i++) {
				power = F.mul(power, factor);
				out[i] = F.mul(p[i], power);
			}
			return out;
		},
		clone: (a) => {
			checkLength(a);
			const out = _create(a.length);
			for (let i = 0; i < a.length; i++) out[i] = a[i];
			return out;
		},
		eval: (a, basis) => {
			checkLength(a, basis);
			let acc = F.ZERO;
			for (let i = 0; i < a.length; i++) acc = F.add(acc, F.mul(a[i], basis[i]));
			return acc;
		},
		monomial: {
			basis: (x, n) => {
				const out = _create(n);
				let pow = F.ONE;
				for (let i = 0; i < n; i++) {
					out[i] = pow;
					pow = F.mul(pow, x);
				}
				return out;
			},
			eval: (a, x) => {
				checkLength(a);
				let acc = F.ZERO;
				for (let i = a.length - 1; i >= 0; i--) acc = F.add(F.mul(acc, x), a[i]);
				return acc;
			}
		},
		lagrange: {
			basis: (x, n, brp = false, weights) => {
				if (!isPowerOfTwo(n)) throw new Error("poly.lagrange: expected power of two length, got " + n);
				const bits = log2(n);
				const cache = weights || (brp ? roots.brp(bits) : roots.roots(bits));
				const out = _create(n);
				const idx = findOmegaIndex(x, n, brp, weights);
				if (idx !== -1) {
					out[idx] = F.ONE;
					return out;
				}
				const tm = F.pow(x, BigInt(n));
				const c = F.mul(F.sub(tm, F.ONE), F.inv(BigInt(n)));
				const denom = _create(n);
				for (let i = 0; i < n; i++) denom[i] = F.sub(x, cache[i]);
				const inv = F.invertBatch(denom);
				for (let i = 0; i < n; i++) out[i] = F.mul(c, F.mul(cache[i], inv[i]));
				return out;
			},
			eval(a, x, brp = false) {
				checkLength(a);
				const idx = findOmegaIndex(x, a.length, brp);
				if (idx !== -1) return a[idx];
				const L = this.basis(x, a.length, brp);
				let acc = F.ZERO;
				for (let i = 0; i < a.length; i++) if (!F.is0(a[i])) acc = F.add(acc, F.mul(a[i], L[i]));
				return acc;
			}
		},
		vanishing(roots) {
			checkPoly("roots", roots);
			if (length !== void 0 && roots.length !== length) throw new Error(`poly: expected fixed length ${length}, got ${roots.length}`);
			const out = _create(roots.length + 1, F.ZERO);
			out[0] = F.ONE;
			for (const r of roots) {
				const neg = F.neg(r);
				for (let j = out.length - 1; j > 0; j--) out[j] = F.add(F.mul(out[j], neg), out[j - 1]);
				out[0] = F.mul(out[0], neg);
			}
			return out;
		}
	};
}
var init_fft = __esmMin((() => {
	init_modular();
}));
/**
* Builds a FROST ciphersuite API from concrete curve and hash hooks.
* @param opts - Ciphersuite construction options. See {@link FrostOpts}.
* @returns FROST API bound to the supplied ciphersuite.
* @example
* Create a suite from a curve-specific option object.
* ```ts
* import { createFROST } from '@noble/curves/abstract/frost.js';
* import { ed25519 } from '@noble/curves/ed25519.js';
* import { sha512 } from '@noble/hashes/sha2.js';
* const frost = createFROST({
*   name: 'FROST-ED25519-SHA512-v1',
*   Point: ed25519.Point,
*   hash: sha512,
* });
* ```
*/
function createFROST(opts) {
	validateObject(opts, {
		name: "string",
		hash: "function"
	}, {
		hashToScalar: "function",
		validatePoint: "function",
		parsePublicKey: "function",
		adjustScalar: "function",
		adjustPoint: "function",
		challenge: "function",
		adjustNonces: "function",
		adjustSecret: "function",
		adjustPublic: "function",
		adjustGroupCommitmentShare: "function",
		adjustTx: "object",
		adjustDKG: "function"
	});
	validatePointCons(opts.Point);
	const { Point, validatePoint, parsePublicKey, adjustScalar, adjustPoint: adjustPointHook, challenge, adjustNonces, adjustSecret, adjustPublic, adjustGroupCommitmentShare, adjustDKG } = opts;
	const Fn = opts.Fn === void 0 ? Point.Fn : opts.Fn;
	const adjustTx = opts.adjustTx === void 0 ? void 0 : {
		encode: opts.adjustTx.encode,
		decode: opts.adjustTx.decode
	};
	if (adjustTx) validateObject(adjustTx, {
		encode: "function",
		decode: "function"
	});
	const hashBytes = opts.hash;
	const hashToScalar = opts.hashToScalar === void 0 ? (msg, opts = { DST: /* @__PURE__ */ new Uint8Array() }) => {
		const t = hashBytes(concatBytes(opts.DST, msg));
		return Fn.create(Fn.isLE ? bytesToNumberLE(t) : bytesToNumberBE(t));
	} : opts.hashToScalar;
	const H1Prefix = utf8ToBytes(opts.H1 !== void 0 ? opts.H1 : opts.name + "rho");
	const H2Prefix = utf8ToBytes(opts.H2 !== void 0 ? opts.H2 : opts.name + "chal");
	const H3Prefix = utf8ToBytes(opts.H3 !== void 0 ? opts.H3 : opts.name + "nonce");
	const H4Prefix = utf8ToBytes(opts.H4 !== void 0 ? opts.H4 : opts.name + "msg");
	const H5Prefix = utf8ToBytes(opts.H5 !== void 0 ? opts.H5 : opts.name + "com");
	const HDKGPrefix = utf8ToBytes(opts.HDKG !== void 0 ? opts.HDKG : opts.name + "dkg");
	const HIDPrefix = utf8ToBytes(opts.HID !== void 0 ? opts.HID : opts.name + "id");
	const H1 = (msg) => hashToScalar(msg, { DST: H1Prefix });
	const H2 = (msg) => hashToScalar(msg, { DST: H2Prefix });
	const H3 = (msg) => hashToScalar(msg, { DST: H3Prefix });
	const H4 = (msg) => hashBytes(concatBytes(H4Prefix, msg));
	const H5 = (msg) => hashBytes(concatBytes(H5Prefix, msg));
	const HDKG = (msg) => hashToScalar(msg, { DST: HDKGPrefix });
	const HID = (msg) => hashToScalar(msg, { DST: HIDPrefix });
	const randomScalar = (rng = randomBytes) => {
		if (typeof rng !== "function") throw new TypeError("\"rng\" expected function, got type=" + typeof rng);
		const t = mapHashToField(rng(getMinHashLength(Fn.ORDER)), Fn.ORDER, Fn.isLE);
		return Fn.isLE ? bytesToNumberLE(t) : bytesToNumberBE(t);
	};
	const serializePoint = (p) => p.toBytes();
	const validatePublicPoint = (p) => {
		p.assertValidity();
		if (p.is0()) throw new Error("invalid point: identity");
		if (!p.isTorsionFree()) throw new Error("bad point: not in prime-order subgroup");
		if (validatePoint) validatePoint(p);
		return p;
	};
	const parsePoint = (bytes) => validatePublicPoint(Point.fromBytes(bytes));
	const nonceCommitments = (identifier, nonces) => ({
		identifier,
		hiding: serializePoint(Point.BASE.multiply(Fn.fromBytes(nonces.hiding))),
		binding: serializePoint(Point.BASE.multiply(Fn.fromBytes(nonces.binding)))
	});
	const adjustPoint = adjustPointHook === void 0 ? (n) => n : adjustPointHook;
	const validateIdentifier = (n) => {
		if (!Fn.isValid(n) || Fn.is0(n)) throw new Error("Invalid identifier " + n);
		return n;
	};
	const serializeIdentifier = (id) => bytesToHex(Fn.toBytes(validateIdentifier(id)));
	const parseIdentifier = (id, title = "identifier") => {
		astring(id, title);
		const n = validateIdentifier(Fn.fromBytes(hexToBytes(id)));
		if (serializeIdentifier(n) !== id) throw new Error("expected canonical identifier hex");
		return n;
	};
	const copyRound1Package = (p) => ({
		identifier: serializeIdentifier(parseIdentifier(p.identifier)),
		commitment: p.commitment.map((c) => copyBytes(c)),
		proofOfKnowledge: copyBytes(p.proofOfKnowledge)
	});
	const canonicalRound1Packages = (packages) => {
		const snapshot = packages.map(copyRound1Package);
		snapshot.sort((a, b) => {
			const ai = parseIdentifier(a.identifier);
			const bi = parseIdentifier(b.identifier);
			return ai < bi ? -1 : ai > bi ? 1 : 0;
		});
		return snapshot;
	};
	const equalRound1Transcripts = (a, b) => {
		if (a.length !== b.length) return false;
		for (let i = 0; i < a.length; i++) {
			const p = a[i];
			const q = b[i];
			if (p.identifier !== q.identifier || p.commitment.length !== q.commitment.length) return false;
			for (let j = 0; j < p.commitment.length; j++) if (!equalBytes(p.commitment[j], q.commitment[j])) return false;
			if (!equalBytes(p.proofOfKnowledge, q.proofOfKnowledge)) return false;
		}
		return true;
	};
	const Signature = {
		encode: (R, z) => {
			let res = concatBytes(serializePoint(R), Fn.toBytes(z));
			if (adjustTx) res = adjustTx.encode(res);
			return res;
		},
		decode: (sig) => {
			if (adjustTx) sig = adjustTx.decode(sig);
			const Rbytes = sig.subarray(0, -Fn.BYTES);
			const R = parsePoint(Rbytes);
			if (serializePoint(R).length !== Rbytes.length) throw new Error("invalid signature encoding");
			return {
				R,
				z: Fn.fromBytes(sig.subarray(-Fn.BYTES))
			};
		}
	};
	const genPointScalarPair = (rng = randomBytes) => {
		let n = randomScalar(rng);
		if (adjustScalar) n = adjustScalar(n);
		let p = Point.BASE.multiply(n);
		return {
			scalar: n,
			point: p
		};
	};
	const nrErr = "roots are unavailable in FROST polynomial mode";
	const Poly = poly(Fn, {
		info: {
			G: Fn.ZERO,
			oddFactor: Fn.ZERO,
			powerOfTwo: 0
		},
		roots() {
			throw new Error(nrErr);
		},
		brp() {
			throw new Error(nrErr);
		},
		inverse() {
			throw new Error(nrErr);
		},
		omega() {
			throw new Error(nrErr);
		},
		clear() {}
	});
	const msm = (points, scalars) => mulAddUnsafe(Point, points, scalars);
	const polynomialEvaluate = (x, coeffs) => {
		if (!coeffs.length) throw new Error("empty coefficients");
		return Poly.monomial.eval(coeffs, x);
	};
	const deriveInterpolatingValue = (L, xi) => {
		const err = "invalid parameters";
		if (!L.some((x) => Fn.eql(x, xi))) throw new Error(err);
		const Lset = new Set(L);
		if (Lset.size !== L.length) throw new Error(err);
		if (!Lset.has(xi)) throw new Error(err);
		let num = Fn.ONE;
		let den = Fn.ONE;
		for (const x of L) {
			if (Fn.eql(x, xi)) continue;
			num = Fn.mul(num, x);
			den = Fn.mul(den, Fn.sub(x, xi));
		}
		return Fn.div(num, den);
	};
	const evalutateVSS = (identifier, commitment) => {
		const monomial = Poly.monomial.basis(identifier, commitment.length);
		return msm(commitment, monomial);
	};
	const generateSecretPolynomial = (signers, secret, coeffs, rng = randomBytes) => {
		validateSigners(signers);
		if (secret !== void 0) abytes(secret, Fn.BYTES, "secret");
		if (coeffs !== void 0) aarray(coeffs, "coeffs");
		if (typeof rng !== "function") throw new TypeError("\"rng\" expected function, got type=" + typeof rng);
		const secretScalar = secret === void 0 ? randomScalar(rng) : Fn.fromBytes(secret);
		if (!coeffs) {
			coeffs = [];
			for (let i = 0; i < signers.min - 1; i++) coeffs.push(randomScalar(rng));
		}
		if (coeffs.length !== signers.min - 1) throw new Error("wrong coefficients length");
		const coefficients = [secretScalar, ...coeffs];
		return {
			coefficients,
			commitment: coefficients.map((i) => Point.BASE.multiply(i)),
			secret: secretScalar
		};
	};
	const ProofOfKnowledge = {
		challenge: (id, verKey, R) => HDKG(concatBytes(Fn.toBytes(id), serializePoint(verKey), serializePoint(R))),
		compute(id, coefficents, commitments, rng = randomBytes) {
			if (coefficents.length < 1) throw new Error("coefficients should have at least one element");
			const { point: R, scalar: k } = genPointScalarPair(rng);
			const verKey = commitments[0];
			const c = this.challenge(id, verKey, R);
			const mu = Fn.add(k, Fn.mul(coefficents[0], c));
			return Signature.encode(R, mu);
		},
		validate(id, commitment, proof) {
			if (commitment.length < 1) throw new Error("commitment should have at least one element");
			const { R, z } = Signature.decode(proof);
			const phi = parsePoint(commitment[0]);
			const c = this.challenge(id, phi, R);
			if (!R.equals(Point.BASE.multiplyUnsafe(z).subtract(phi.multiplyUnsafe(c)))) throw new Error("invalid proof of knowledge");
		}
	};
	const Basic = {
		challenge: (R, PK, msg) => {
			if (challenge) return challenge(R, PK, msg);
			return H2(concatBytes(serializePoint(R), serializePoint(PK), msg));
		},
		sign(msg, sk, rng = randomBytes) {
			const { point: R, scalar: r } = genPointScalarPair(rng);
			const PK = Point.BASE.multiply(sk);
			const c = this.challenge(R, PK, msg);
			return [R, Fn.add(r, Fn.mul(c, sk))];
		},
		verify(msg, R, z, PK) {
			if (adjustPointHook) PK = adjustPointHook(PK);
			if (adjustPointHook) R = adjustPointHook(R);
			const c = this.challenge(R, PK, msg);
			const zB = Point.BASE.multiplyUnsafe(z);
			const cA = PK.multiplyUnsafe(c);
			let check = zB.subtract(cA).subtract(R);
			if (check.clearCofactor) check = check.clearCofactor();
			return Point.ZERO.equals(check);
		}
	};
	const validateSecretShare = (identifier, commitment, signingShare) => {
		if (!Point.BASE.multiply(signingShare).equals(evalutateVSS(identifier, commitment))) throw new Error("invalid secret share");
	};
	const Identifier = {
		fromNumber(n) {
			if (!Number.isSafeInteger(n)) throw new Error("expected safe interger");
			return serializeIdentifier(BigInt(n));
		},
		derive(s) {
			astring(s, "s");
			return serializeIdentifier(HID(utf8ToBytes(s)));
		}
	};
	const generateNonce = (secret, rng = randomBytes) => H3(concatBytes(rng(32), Fn.toBytes(secret)));
	const getGroupCommitment = (GPK, commitmentList, msg) => {
		const CL = commitmentList.map((i) => [
			i.identifier,
			parseIdentifier(i.identifier),
			parsePoint(i.hiding),
			parsePoint(i.binding)
		]);
		CL.sort((a, b) => a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0);
		const Cbytes = [];
		for (const [_, id, hC, bC] of CL) Cbytes.push(Fn.toBytes(id), serializePoint(hC), serializePoint(bC));
		const encodedCommitmentHash = H5(concatBytes(...Cbytes));
		const rhoPrefix = concatBytes(serializePoint(GPK), H4(msg), encodedCommitmentHash);
		const bindingFactors = {};
		for (const [i, id] of CL) bindingFactors[i] = H1(concatBytes(rhoPrefix, Fn.toBytes(id)));
		let hidingSum = Point.ZERO;
		const points = [];
		const scalars = [];
		for (const [i, _, hC, bC] of CL) {
			if (Point.ZERO.equals(hC) || Point.ZERO.equals(bC)) throw new Error("infinity commitment");
			hidingSum = hidingSum.add(hC);
			points.push(bC);
			scalars.push(bindingFactors[i]);
		}
		const groupCommitment = hidingSum.add(msm(points, scalars));
		return {
			identifiers: CL.map((i) => i[1]),
			groupCommitment,
			bindingFactors
		};
	};
	const prepareShare = (PK, commitmentList, msg, identifier) => {
		const GPK = adjustPoint(parsePoint(PK));
		const id = parseIdentifier(identifier);
		const { identifiers, groupCommitment, bindingFactors } = getGroupCommitment(GPK, commitmentList, msg);
		const bindingFactor = bindingFactors[identifier];
		return {
			lambda: deriveInterpolatingValue(identifiers, id),
			challenge: Basic.challenge(groupCommitment, GPK, msg),
			bindingFactor,
			groupCommitment
		};
	};
	Object.freeze(Identifier);
	const frost = {
		Identifier,
		DKG: Object.freeze({
			round1: (id, signers, secret, rng = randomBytes) => {
				const idNum = parseIdentifier(id, "id");
				validateSigners(signers);
				const { coefficients, commitment } = generateSecretPolynomial(signers, secret, void 0, rng);
				const proofOfKnowledge = ProofOfKnowledge.compute(idNum, coefficients, commitment, rng);
				const commitmentBytes = commitment.map(serializePoint);
				return {
					public: {
						identifier: serializeIdentifier(idNum),
						commitment: commitmentBytes,
						proofOfKnowledge
					},
					secret: {
						identifier: idNum,
						coefficients,
						commitment: commitment.map(serializePoint),
						signers: {
							min: signers.min,
							max: signers.max
						},
						step: 1
					}
				};
			},
			round2: (secret, others) => {
				validateObject(secret, {
					identifier: "bigint",
					commitment: "object",
					signers: "object"
				}, {
					coefficients: "object",
					round1Cache: "object",
					round2Cache: "object",
					step: "number"
				}, "secret");
				validateSigners(secret.signers, "secret.signers");
				aarray(others, "others");
				if (others.length !== secret.signers.max - 1) throw new Error("wrong number of round1 packages");
				if (!secret.coefficients || secret.step === 3) throw new Error("round3 package used in round2");
				const authenticatedRound1 = canonicalRound1Packages(others);
				if (secret.round2Cache !== void 0) {
					if (secret.round1Cache === void 0 || !equalRound1Transcripts(secret.round1Cache, authenticatedRound1)) throw new Error("round1 packages do not match authenticated transcript");
					return secret.round2Cache;
				}
				const res = {};
				for (const p of authenticatedRound1) {
					if (p.commitment.length !== secret.signers.min) throw new Error("wrong number of commitments");
					const id = parseIdentifier(p.identifier);
					if (id === secret.identifier) throw new Error("duplicate id=" + serializeIdentifier(id));
					ProofOfKnowledge.validate(id, p.commitment, p.proofOfKnowledge);
					for (const c of p.commitment) parsePoint(c);
					if (res[p.identifier]) throw new Error("Duplicate id=" + id);
					const signingShare = Fn.toBytes(polynomialEvaluate(id, secret.coefficients));
					res[p.identifier] = {
						identifier: serializeIdentifier(secret.identifier),
						signingShare
					};
				}
				secret.round1Cache = authenticatedRound1;
				secret.round2Cache = res;
				secret.step = 2;
				return res;
			},
			round3: (secret, round1, round2) => {
				validateObject(secret, {
					identifier: "bigint",
					commitment: "object",
					signers: "object"
				}, {
					coefficients: "object",
					round1Cache: "object",
					round2Cache: "object",
					step: "number"
				}, "secret");
				validateSigners(secret.signers, "secret.signers");
				aarray(round1, "round1");
				aarray(round2, "round2");
				if (round1.length !== secret.signers.max - 1) throw new Error("wrong length of round1 packages");
				if (!secret.coefficients || secret.step !== 2 || !secret.round1Cache) throw new Error("round2 package used in round3");
				const suppliedRound1 = canonicalRound1Packages(round1);
				const authenticatedRound1 = secret.round1Cache;
				if (!equalRound1Transcripts(authenticatedRound1, suppliedRound1)) throw new Error("round1 packages do not match authenticated transcript");
				if (round2.length !== authenticatedRound1.length) throw new Error("wrong length of round2 packages");
				const merged = {};
				for (const r1 of authenticatedRound1) {
					if (!r1.identifier || !r1.commitment) throw new Error("wrong round1 share");
					merged[r1.identifier] = { ...r1 };
				}
				for (const r2 of round2) {
					if (!r2.identifier || !r2.signingShare) throw new Error("wrong round2 share");
					if (!merged[r2.identifier]) throw new Error("round1 share for " + r2.identifier + " is missing");
					merged[r2.identifier].signingShare = r2.signingShare;
				}
				if (Object.keys(merged).length !== authenticatedRound1.length) throw new Error("mismatch identifiers between rounds");
				let signingShare = Fn.ZERO;
				if (secret.commitment.length !== secret.signers.min) throw new Error("wrong commitments length");
				const localCommitment = secret.commitment.map(parsePoint);
				const localShare = polynomialEvaluate(secret.identifier, secret.coefficients);
				validateSecretShare(secret.identifier, localCommitment, localShare);
				const localCommitmentBytes = localCommitment.map(serializePoint);
				const commitments = { [serializeIdentifier(secret.identifier)]: localCommitmentBytes };
				for (const k in merged) {
					const v = merged[k];
					if (!v.signingShare || !v.commitment) throw new Error("mismatch identifiers");
					const id = parseIdentifier(k);
					const signingSharePart = Fn.fromBytes(v.signingShare);
					const commitment = v.commitment.map(parsePoint);
					validateSecretShare(secret.identifier, commitment, signingSharePart);
					signingShare = Fn.add(signingShare, signingSharePart);
					const idSer = serializeIdentifier(id);
					if (commitments[idSer]) throw new Error("duplicated id=" + idSer);
					commitments[idSer] = v.commitment;
				}
				signingShare = Fn.add(signingShare, localShare);
				const mergedCommitment = new Array(secret.signers.min).fill(Point.ZERO);
				for (const k in commitments) {
					const v = commitments[k];
					if (v.length !== secret.signers.min) throw new Error("wrong commitments length");
					for (let i = 0; i < v.length; i++) mergedCommitment[i] = mergedCommitment[i].add(parsePoint(v[i]));
				}
				const mergedCommitmentBytes = mergedCommitment.map(serializePoint);
				const verifyingShares = {};
				for (const k in commitments) verifyingShares[k] = serializePoint(evalutateVSS(parseIdentifier(k), mergedCommitment));
				let res = {
					public: {
						signers: {
							min: secret.signers.min,
							max: secret.signers.max
						},
						commitments: mergedCommitmentBytes,
						verifyingShares: Object.fromEntries(Object.entries(verifyingShares).map(([k, v]) => [k, v.slice()]))
					},
					secret: {
						identifier: serializeIdentifier(secret.identifier),
						signingShare: Fn.toBytes(signingShare)
					}
				};
				if (adjustDKG) res = adjustDKG(res);
				for (let i = 0; i < secret.coefficients.length; i++) secret.coefficients[i] -= secret.coefficients[i];
				delete secret.coefficients;
				delete secret.round1Cache;
				delete secret.round2Cache;
				secret.step = 3;
				return res;
			},
			clean(secret) {
				validateObject(secret, {
					identifier: "bigint",
					commitment: "object",
					signers: "object"
				}, {
					coefficients: "object",
					round1Cache: "object",
					round2Cache: "object",
					step: "number"
				}, "secret");
				secret.identifier -= secret.identifier;
				if (secret.coefficients) for (let i = 0; i < secret.coefficients.length; i++) secret.coefficients[i] -= secret.coefficients[i];
				delete secret.round1Cache;
				delete secret.round2Cache;
				secret.step = 3;
			}
		}),
		trustedDealer(signers, identifiers, secret, rng = randomBytes) {
			validateSigners(signers);
			if (identifiers === void 0) {
				identifiers = [];
				for (let i = 1; i <= signers.max; i++) identifiers.push(Identifier.fromNumber(i));
			} else {
				aarray(identifiers, "identifiers");
				if (identifiers.length !== signers.max) throw new Error("identifiers should be array of " + signers.max);
			}
			const identifierNums = {};
			for (const id of identifiers) {
				const idNum = parseIdentifier(id);
				if (id in identifierNums) throw new Error("duplicated id=" + id);
				identifierNums[id] = idNum;
			}
			const sp = generateSecretPolynomial(signers, secret, void 0, rng);
			const commitmentBytes = sp.commitment.map(serializePoint);
			const secretShares = {};
			const verifyingShares = {};
			for (const id of identifiers) {
				const signingShare = polynomialEvaluate(identifierNums[id], sp.coefficients);
				verifyingShares[id] = serializePoint(Point.BASE.multiply(signingShare));
				secretShares[id] = {
					identifier: id,
					signingShare: Fn.toBytes(signingShare)
				};
			}
			return {
				public: {
					signers: {
						min: signers.min,
						max: signers.max
					},
					commitments: commitmentBytes,
					verifyingShares
				},
				secretShares
			};
		},
		validateSecret(secret, pub) {
			validateObject(secret, {
				identifier: "string",
				signingShare: "object"
			}, {}, "secret");
			abytes(secret.signingShare, Fn.BYTES, "secret.signingShare");
			validateObject(pub, {
				signers: "object",
				commitments: "object",
				verifyingShares: "object"
			}, {}, "pub");
			validateSigners(pub.signers, "pub.signers");
			aarray(pub.commitments, "pub.commitments");
			const id = parseIdentifier(secret.identifier);
			const commitment = pub.commitments.map(parsePoint);
			const signingShare = Fn.fromBytes(secret.signingShare);
			validateSecretShare(id, commitment, signingShare);
		},
		commit(secret, rng = randomBytes) {
			validateObject(secret, {
				identifier: "string",
				signingShare: "object"
			}, {}, "secret");
			abytes(secret.signingShare, Fn.BYTES, "secret.signingShare");
			if (typeof rng !== "function") throw new TypeError("\"rng\" expected function, got type=" + typeof rng);
			const secretScalar = Fn.fromBytes(secret.signingShare);
			const hiding = generateNonce(secretScalar, rng);
			const binding = generateNonce(secretScalar, rng);
			const nonces = {
				hiding: Fn.toBytes(hiding),
				binding: Fn.toBytes(binding)
			};
			return {
				nonces,
				commitments: nonceCommitments(secret.identifier, nonces)
			};
		},
		signShare(secret, pub, nonces, commitmentList, msg) {
			validateObject(secret, {
				identifier: "string",
				signingShare: "object"
			}, {}, "secret");
			abytes(secret.signingShare, Fn.BYTES, "secret.signingShare");
			validateObject(pub, {
				signers: "object",
				commitments: "object",
				verifyingShares: "object"
			}, {}, "pub");
			validateSigners(pub.signers, "pub.signers");
			aarray(pub.commitments, "pub.commitments");
			validateObject(nonces, {
				hiding: "object",
				binding: "object"
			}, {}, "nonces");
			abytes(nonces.hiding, Fn.BYTES, "nonces.hiding");
			abytes(nonces.binding, Fn.BYTES, "nonces.binding");
			aarray(commitmentList, "commitmentList");
			abytes(msg, void 0, "msg");
			validateCommitmentsNum(pub.signers, commitmentList.length);
			const hidingNonce0 = Fn.fromBytes(nonces.hiding);
			const bindingNonce0 = Fn.fromBytes(nonces.binding);
			if (Fn.is0(hidingNonce0) || Fn.is0(bindingNonce0)) throw new Error("signing nonces already used");
			const expectedCommitment = {
				identifier: secret.identifier,
				hiding: serializePoint(Point.BASE.multiply(hidingNonce0)),
				binding: serializePoint(Point.BASE.multiply(bindingNonce0))
			};
			const commitment = commitmentList.find((i) => i.identifier === secret.identifier);
			if (!commitment) throw new Error("missing signer commitment");
			if (bytesToHex(commitment.hiding) !== bytesToHex(expectedCommitment.hiding) || bytesToHex(commitment.binding) !== bytesToHex(expectedCommitment.binding)) throw new Error("incorrect signer commitment");
			if (adjustSecret) secret = adjustSecret(secret, pub);
			if (adjustPublic) pub = adjustPublic(pub);
			const SK = Fn.fromBytes(secret.signingShare);
			const { lambda, challenge, bindingFactor, groupCommitment } = prepareShare(pub.commitments[0], commitmentList, msg, secret.identifier);
			const N = adjustNonces ? adjustNonces(groupCommitment, nonces) : nonces;
			const hidingNonce = adjustNonces ? Fn.fromBytes(N.hiding) : hidingNonce0;
			const bindingNonce = adjustNonces ? Fn.fromBytes(N.binding) : bindingNonce0;
			const t = Fn.mul(Fn.mul(lambda, SK), challenge);
			const t2 = Fn.mul(bindingNonce, bindingFactor);
			const r = Fn.toBytes(Fn.add(Fn.add(hidingNonce, t2), t));
			nonces.hiding.fill(0);
			nonces.binding.fill(0);
			return r;
		},
		verifyShare(pub, commitmentList, msg, identifier, sigShare) {
			validateObject(pub, {
				signers: "object",
				commitments: "object",
				verifyingShares: "object"
			}, {}, "pub");
			validateSigners(pub.signers, "pub.signers");
			aarray(pub.commitments, "pub.commitments");
			aarray(commitmentList, "commitmentList");
			abytes(msg, void 0, "msg");
			parseIdentifier(identifier);
			abytes(sigShare, Fn.BYTES, "sigShare");
			if (adjustPublic) pub = adjustPublic(pub);
			const comm = commitmentList.find((i) => i.identifier === identifier);
			if (!comm) throw new Error("cannot find identifier commitment");
			const PK = parsePoint(pub.verifyingShares[identifier]);
			const hidingNonceCommitment = parsePoint(comm.hiding);
			const bindingNonceCommitment = parsePoint(comm.binding);
			const { lambda, challenge, bindingFactor, groupCommitment } = prepareShare(pub.commitments[0], commitmentList, msg, identifier);
			let commShare = hidingNonceCommitment.add(bindingNonceCommitment.multiplyUnsafe(bindingFactor));
			if (adjustGroupCommitmentShare) commShare = adjustGroupCommitmentShare(groupCommitment, commShare);
			const l = Point.BASE.multiplyUnsafe(Fn.fromBytes(sigShare));
			const r = commShare.add(PK.multiplyUnsafe(Fn.mul(challenge, lambda)));
			return l.equals(r);
		},
		aggregate(pub, commitmentList, msg, sigShares) {
			validateObject(pub, {
				signers: "object",
				commitments: "object",
				verifyingShares: "object"
			}, {}, "pub");
			validateSigners(pub.signers, "pub.signers");
			aarray(pub.commitments, "pub.commitments");
			aarray(commitmentList, "commitmentList");
			abytes(msg, void 0, "msg");
			validateObject(sigShares, {}, {}, "sigShares");
			const rawPub = pub;
			if (adjustPublic) pub = adjustPublic(pub);
			try {
				validateCommitmentsNum(pub.signers, commitmentList.length);
			} catch {
				throw new AggErr("aggregation failed", []);
			}
			const ids = commitmentList.map((i) => i.identifier);
			const seen = /* @__PURE__ */ new Set();
			for (const id of ids) {
				if (seen.has(id)) throw new AggErr("aggregation failed", []);
				seen.add(id);
			}
			if (ids.length !== Object.keys(sigShares).length) throw new AggErr("aggregation failed", []);
			for (const id of ids) if (!(id in sigShares) || !(id in pub.verifyingShares)) throw new AggErr("aggregation failed", []);
			const GPK = parsePoint(pub.commitments[0]);
			const { groupCommitment } = getGroupCommitment(GPK, commitmentList, msg);
			let z = Fn.ZERO;
			for (const id of ids) z = Fn.add(z, Fn.fromBytes(sigShares[id]));
			if (!Basic.verify(msg, groupCommitment, z, GPK)) {
				const cheaters = [];
				for (const id of ids) if (!this.verifyShare(rawPub, commitmentList, msg, id, sigShares[id])) cheaters.push(id);
				throw new AggErr("aggregation failed", cheaters);
			}
			return Signature.encode(groupCommitment, z);
		},
		sign(msg, secretKey) {
			let sk = Fn.fromBytes(secretKey);
			if (adjustScalar) sk = adjustScalar(sk);
			const [R, z] = Basic.sign(msg, sk);
			return Signature.encode(R, z);
		},
		verify(sig, msg, publicKey) {
			const PK = parsePublicKey ? validatePublicPoint(parsePublicKey(publicKey)) : parsePoint(publicKey);
			const { R, z } = Signature.decode(sig);
			return Basic.verify(msg, R, z, PK);
		},
		combineSecret(shares, signers) {
			aarray(shares, "shares");
			validateSigners(signers);
			if (shares.length < signers.min || shares.length > signers.max) throw new Error("wrong secret shares array");
			const points = [];
			const seen = {};
			for (const s of shares) {
				const idNum = parseIdentifier(s.identifier);
				const id = serializeIdentifier(idNum);
				if (seen[id]) throw new Error("duplicated id=" + id);
				seen[id] = true;
				points.push([idNum, Fn.fromBytes(s.signingShare)]);
			}
			const xCoords = points.map(([x]) => x);
			let res = Fn.ZERO;
			for (const [x, y] of points) res = Fn.add(res, Fn.mul(y, deriveInterpolatingValue(xCoords, x)));
			return Fn.toBytes(res);
		},
		utils: Object.freeze({
			Fn,
			randomScalar: (rng = randomBytes) => Fn.toBytes(genPointScalarPair(rng).scalar),
			generateSecretPolynomial: (signers, secret, coeffs, rng) => {
				const res = generateSecretPolynomial(signers, secret, coeffs, rng);
				return {
					...res,
					commitment: res.commitment.map(serializePoint)
				};
			}
		})
	};
	return Object.freeze(frost);
}
var validateSigners, validateCommitmentsNum, AggErr;
var init_frost = __esmMin((() => {
	init_utils();
	init_utils$1();
	init_curve();
	init_fft();
	init_modular();
	validateSigners = (signers, title = "signers") => {
		validateObject(signers, {
			min: "number",
			max: "number"
		}, {}, title);
		asafenumber(signers.min, title + ".min");
		asafenumber(signers.max, title + ".max");
		if (signers.min < 2 || signers.max < 2 || signers.min > signers.max) throw new Error("Wrong signers info: min=" + signers.min + " max=" + signers.max);
	};
	validateCommitmentsNum = (signers, len) => {
		if (len < signers.min || len > signers.max) throw new Error("Wrong number of commitments=" + len);
	};
	AggErr = class extends Error {
		cheaters;
		constructor(msg, cheaters) {
			super(msg);
			this.cheaters = cheaters;
		}
	};
}));
var _0n, DERErr, _DER, DER;
var init_der = __esmMin((() => {
	init_utils$1();
	_0n = /* @__PURE__ */ BigInt(0);
	DERErr = class extends Error {
		constructor(m = "") {
			/*! noble-curves - MIT License (c) 2022 Paul Miller (paulmillr.com) */
			super(m);
		}
	};
	_DER = {
		Err: DERErr,
		_tlv: {
			encode: (tag, data) => {
				const { Err: E } = _DER;
				asafenumber(tag, "tag");
				if (tag < 0 || tag > 255) throw new E("tlv.encode: wrong tag");
				astring(data, "data");
				if (data.length & 1) throw new E("tlv.encode: unpadded data");
				const dataLen = data.length / 2;
				const len = numberToHexUnpadded(dataLen);
				if (len.length / 2 & 128) throw new E("tlv.encode: long form length too big");
				const lenLen = dataLen > 127 ? numberToHexUnpadded(len.length / 2 | 128) : "";
				return numberToHexUnpadded(tag) + lenLen + len + data;
			},
			decode(tag, data) {
				const { Err: E } = _DER;
				data = abytes(data, void 0, "DER data");
				let pos = 0;
				if (tag < 0 || tag > 255) throw new E("tlv.decode: wrong tag");
				if (data.length < 2 || data[pos++] !== tag) throw new E("tlv.decode: wrong tlv");
				const first = data[pos++];
				const isLong = !!(first & 128);
				let length = 0;
				if (!isLong) length = first;
				else {
					const lenLen = first & 127;
					if (!lenLen) throw new E("tlv.decode(long): indefinite length not supported");
					if (lenLen > 4) throw new E("tlv.decode(long): byte length is too big");
					const lengthBytes = data.subarray(pos, pos + lenLen);
					if (lengthBytes.length !== lenLen) throw new E("tlv.decode: length bytes not complete");
					if (lengthBytes[0] === 0) throw new E("tlv.decode(long): zero leftmost byte");
					for (const b of lengthBytes) length = length << 8 | b;
					pos += lenLen;
					if (length < 128) throw new E("tlv.decode(long): not minimal encoding");
				}
				const v = data.subarray(pos, pos + length);
				if (v.length !== length) throw new E("tlv.decode: wrong value length");
				return {
					v,
					l: data.subarray(pos + length)
				};
			}
		},
		_int: {
			encode(num) {
				const { Err: E } = _DER;
				abignumber(num);
				if (num < _0n) throw new E("integer: negative integers are not allowed");
				let hex = numberToHexUnpadded(num);
				if (Number.parseInt(hex[0], 16) & 8) hex = "00" + hex;
				if (hex.length & 1) throw new E("unexpected DER parsing assertion: unpadded hex");
				return hex;
			},
			decode(data) {
				const { Err: E } = _DER;
				if (data.length < 1) throw new E("invalid signature integer: empty");
				if (data[0] & 128) throw new E("invalid signature integer: negative");
				if (data.length > 1 && data[0] === 0 && !(data[1] & 128)) throw new E("invalid signature integer: unnecessary leading zero");
				return bytesToNumberBE(data);
			}
		},
		toSig(bytes, maxScalarBytes) {
			const { Err: E, _int: int, _tlv: tlv } = _DER;
			if (maxScalarBytes !== void 0) {
				asafenumber(maxScalarBytes, "maxScalarBytes");
				if (maxScalarBytes < 1) throw new E("invalid signature: maxScalarBytes must be positive");
			}
			const data = abytes(bytes, void 0, "signature");
			const { v: seqBytes, l: seqLeftBytes } = tlv.decode(48, data);
			if (seqLeftBytes.length) throw new E("invalid signature: left bytes after parsing");
			const { v: rBytes, l: rLeftBytes } = tlv.decode(2, seqBytes);
			const { v: sBytes, l: sLeftBytes } = tlv.decode(2, rLeftBytes);
			if (sLeftBytes.length) throw new E("invalid signature: left bytes after parsing");
			if (maxScalarBytes !== void 0 && (rBytes.length > maxScalarBytes || sBytes.length > maxScalarBytes)) throw new E("invalid signature: integer too large");
			return {
				r: int.decode(rBytes),
				s: int.decode(sBytes)
			};
		},
		hexFromSig(sig) {
			const { _tlv: tlv, _int: int } = _DER;
			validateObject(sig, {
				r: "bigint",
				s: "bigint"
			}, {}, "sig");
			const seq = tlv.encode(2, int.encode(sig.r)) + tlv.encode(2, int.encode(sig.s));
			return tlv.encode(48, seq);
		}
	};
	DER = /* @__PURE__ */ (() => {
		Object.freeze(_DER._tlv);
		Object.freeze(_DER._int);
		return Object.freeze(_DER);
	})();
}));
export { PrimeEdwardsPoint as a, init_edwards as c, createKeygen as d, init_curve as f, validatePointCons as g, probeRandomBytes as h, init_frost as i, ScalarMultiplier as l, normalizeZ as m, init_der as n, eddsa as o, mulAddUnsafe as p, createFROST as r, edwards as s, DER as t, createCurveFields as u };
