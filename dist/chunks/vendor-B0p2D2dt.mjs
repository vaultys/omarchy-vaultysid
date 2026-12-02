import { n as __esmMin, r as __exportAll } from "./rolldown-runtime-TCK6c26A.mjs";
import { C as hexToBytes, S as concatBytes, _ as sha512, p as init_sha2, v as abytes, w as init_utils } from "./vendor-DT7oUrxM.mjs";
import { a as PrimeEdwardsPoint, c as init_edwards, i as init_frost, o as eddsa, r as createFROST, s as edwards } from "./vendor-XWu4F3zv.mjs";
import { S as pow2, a as init_oprf, c as _DST_scalar, d as init_hash_to_curve, g as FpSqrtEven, i as createOPRF, l as createHasher, m as FpInvertBatch, o as init_montgomery, s as montgomery, u as expand_message_xmd, v as init_modular, x as mod, y as isNegativeLE } from "./vendor-DjRzc-8r.mjs";
import { S as equalBytes, T as init_utils$1, f as asciiToBytes, v as bytesToNumberLE } from "./vendor-DsDKH1n1.mjs";
var ed25519_exports = /* @__PURE__ */ __exportAll({
	ED25519_TORSION_SUBGROUP: () => ED25519_TORSION_SUBGROUP,
	_map_to_curve_elligator2_curve25519: () => _map_to_curve_elligator2_curve25519,
	ed25519: () => ed25519,
	ed25519_FROST: () => ed25519_FROST,
	ed25519_hasher: () => ed25519_hasher,
	ed25519ctx: () => ed25519ctx,
	ed25519ph: () => ed25519ph,
	ristretto255: () => ristretto255,
	ristretto255_FROST: () => ristretto255_FROST,
	ristretto255_hasher: () => ristretto255_hasher,
	ristretto255_oprf: () => ristretto255_oprf,
	x25519: () => x25519
});
/*! noble-curves - MIT License (c) 2022 Paul Miller (paulmillr.com) */
function ed25519_pow_2_252_3(x) {
	const _10n = BigInt(10), _20n = BigInt(20), _40n = BigInt(40), _80n = BigInt(80);
	const P = ed25519_CURVE_p;
	const b2 = x * x % P * x % P;
	const b4 = pow2(b2, _2n, P) * b2 % P;
	const b5 = pow2(b4, _1n, P) * x % P;
	const b10 = pow2(b5, _5n, P) * b5 % P;
	const b20 = pow2(b10, _10n, P) * b10 % P;
	const b40 = pow2(b20, _20n, P) * b20 % P;
	const b80 = pow2(b40, _40n, P) * b40 % P;
	const b160 = pow2(b80, _80n, P) * b80 % P;
	const b240 = pow2(b160, _80n, P) * b80 % P;
	const b250 = pow2(b240, _10n, P) * b10 % P;
	return {
		pow_p_5_8: pow2(b250, _2n, P) * x % P,
		b2
	};
}
function adjustScalarBytes(bytes) {
	bytes[0] &= 248;
	bytes[31] &= 127;
	bytes[31] |= 64;
	return bytes;
}
function uvRatio(u, v) {
	const P = ed25519_CURVE_p;
	const v3 = mod(v * v * v, P);
	const pow = ed25519_pow_2_252_3(u * mod(v3 * v3 * v, P)).pow_p_5_8;
	let x = mod(u * v3 * pow, P);
	const vx2 = mod(v * x * x, P);
	const root1 = x;
	const root2 = mod(x * ED25519_SQRT_M1, P);
	const useRoot1 = vx2 === u;
	const useRoot2 = vx2 === mod(-u, P);
	const noRoot = vx2 === mod(-u * ED25519_SQRT_M1, P);
	if (useRoot1) x = root1;
	if (useRoot2 || noRoot) x = root2;
	if (isNegativeLE(x, P)) x = mod(-x, P);
	return {
		isValid: useRoot1 || useRoot2,
		value: x
	};
}
function toMontgomery(point) {
	const { y } = point;
	return Fp.toBytes(Fp.div(_1n + y, _1n - y));
}
function toMontgomerySecret(secretKey) {
	const size = ed25519_Point.Fp.BYTES;
	abytes(secretKey, size);
	return adjustScalarBytes(sha512(secretKey.subarray(0, size))).subarray(0, size);
}
function ed25519_domain(data, ctx, phflag) {
	if (ctx.length > 255) throw new Error("Context is too big");
	return concatBytes(asciiToBytes("SigEd25519 no Ed25519 collisions"), new Uint8Array([phflag ? 1 : 0, ctx.length]), ctx, data);
}
function ed(opts) {
	return eddsa(ed25519_Point, sha512, Object.assign({
		adjustScalarBytes,
		toMontgomery,
		toMontgomerySecret,
		zip215: true
	}, opts));
}
/**
* RFC 9380 method `map_to_curve_elligator2_curve25519`. Experimental name: may be renamed later.
* @private
*/
function _map_to_curve_elligator2_curve25519(u) {
	let tv1 = Fp.sqr(u);
	tv1 = Fp.mul(tv1, _2n);
	let xd = Fp.add(tv1, Fp.ONE);
	let x1n = Fp.neg(ELL2_J);
	let tv2 = Fp.sqr(xd);
	let gxd = Fp.mul(tv2, xd);
	let gx1 = Fp.mul(tv1, ELL2_J);
	gx1 = Fp.mul(gx1, x1n);
	gx1 = Fp.add(gx1, tv2);
	gx1 = Fp.mul(gx1, x1n);
	let tv3 = Fp.sqr(gxd);
	tv2 = Fp.sqr(tv3);
	tv3 = Fp.mul(tv3, gxd);
	tv3 = Fp.mul(tv3, gx1);
	tv2 = Fp.mul(tv2, tv3);
	let y11 = ed25519_pow_2_252_3(tv2).pow_p_5_8;
	y11 = Fp.mul(y11, tv3);
	let y12 = Fp.mul(y11, ELL2_C3);
	tv2 = Fp.sqr(y11);
	tv2 = Fp.mul(tv2, gxd);
	let e1 = Fp.eql(tv2, gx1);
	let y1 = Fp.cmov(y12, y11, e1);
	let x2n = Fp.mul(x1n, tv1);
	let y21 = Fp.mul(y11, u);
	y21 = Fp.mul(y21, ELL2_C2);
	let y22 = Fp.mul(y21, ELL2_C3);
	let gx2 = Fp.mul(gx1, tv1);
	tv2 = Fp.sqr(y21);
	tv2 = Fp.mul(tv2, gxd);
	let e2 = Fp.eql(tv2, gx2);
	let y2 = Fp.cmov(y22, y21, e2);
	tv2 = Fp.sqr(y1);
	tv2 = Fp.mul(tv2, gxd);
	let e3 = Fp.eql(tv2, gx1);
	let xn = Fp.cmov(x2n, x1n, e3);
	let y = Fp.cmov(y2, y1, e3);
	let e4 = Fp.isOdd(y);
	y = Fp.cmov(y, Fp.neg(y), e3 !== e4);
	return {
		xMn: xn,
		xMd: xd,
		yMn: y,
		yMd: _1n
	};
}
function map_to_curve_elligator2_edwards25519(u) {
	const { xMn, xMd, yMn, yMd } = _map_to_curve_elligator2_curve25519(u);
	let xn = Fp.mul(xMn, yMd);
	xn = Fp.mul(xn, ELL2_C1_EDWARDS);
	let xd = Fp.mul(xMd, yMn);
	let yn = Fp.sub(xMn, xMd);
	let yd = Fp.add(xMn, xMd);
	let tv1 = Fp.mul(xd, yd);
	let e = Fp.eql(tv1, Fp.ZERO);
	xn = Fp.cmov(xn, Fp.ZERO, e);
	xd = Fp.cmov(xd, Fp.ONE, e);
	yn = Fp.cmov(yn, Fp.ONE, e);
	yd = Fp.cmov(yd, Fp.ONE, e);
	const [xd_inv, yd_inv] = FpInvertBatch(Fp, [xd, yd], true);
	return {
		x: Fp.mul(xn, xd_inv),
		y: Fp.mul(yn, yd_inv)
	};
}
/**
* Computes Elligator map for Ristretto255.
* Primary formula source is RFC 9496 §4.3.4 MAP; RFC 9380 Appendix B builds
* `hash_to_ristretto255` on top of this helper.
* Returns an internal Edwards representative, not a public `_RistrettoPoint`.
*/
function calcElligatorRistrettoMap(r0) {
	const { d } = ed25519_CURVE;
	const r = Fp.mul(Fp.mulN(SQRT_M1, r0), r0);
	const Ns = Fp.mul(Fp.addN(r, _1n), ONE_MINUS_D_SQ);
	let c = BigInt(-1);
	const D = Fp.mul(Fp.subN(c, Fp.mulN(d, r)), Fp.add(r, d));
	let { isValid: Ns_D_is_sq, value: s } = uvRatio(Ns, D);
	let s_ = Fp.mul(s, r0);
	if (!Fp.isOdd(s_)) s_ = Fp.neg(s_);
	if (!Ns_D_is_sq) s = s_;
	if (!Ns_D_is_sq) c = r;
	const Nt = Fp.sub(Fp.mulN(Fp.mulN(c, Fp.subN(r, _1n)), D_MINUS_ONE_SQ), D);
	const s2 = Fp.sqrN(s);
	const W0 = Fp.mul(Fp.addN(s, s), D);
	const W1 = Fp.mul(Nt, SQRT_AD_MINUS_ONE);
	const W2 = Fp.sub(_1n, s2);
	const W3 = Fp.add(_1n, s2);
	return new ed25519_Point(Fp.mul(W0, W3), Fp.mul(W2, W1), Fp.mul(W1, W3), Fp.mul(W0, W2));
}
var _0n, _1n, _2n, _3n, _5n, _8n, ed25519_CURVE_p, ed25519_CURVE, ED25519_SQRT_M1, ed25519_Point, Fp, Fn, ed25519, ed25519ctx, ed25519ph, ed25519_FROST, x25519, ELL2_C1, ELL2_C2, ELL2_C3, ELL2_J, ELL2_C1_EDWARDS, ed25519_hasher, SQRT_M1, SQRT_AD_MINUS_ONE, INVSQRT_A_MINUS_D, ONE_MINUS_D_SQ, D_MINUS_ONE_SQ, invertSqrt, MAX_255B, bytes255ToNumberLE, _RistrettoPoint, ristretto255, ristretto255_hasher, ristretto255_oprf, ristretto255_FROST, ED25519_TORSION_SUBGROUP;
var init_ed25519 = __esmMin((() => {
	init_sha2();
	init_utils();
	init_edwards();
	init_frost();
	init_hash_to_curve();
	init_modular();
	init_montgomery();
	init_oprf();
	init_utils$1();
	_0n = /* @__PURE__ */ BigInt(0);
	_1n = /* @__PURE__ */ BigInt(1);
	_2n = /* @__PURE__ */ BigInt(2);
	_3n = /* @__PURE__ */ BigInt(3);
	_5n = /* @__PURE__ */ BigInt(5);
	_8n = /* @__PURE__ */ BigInt(8);
	ed25519_CURVE_p = /* @__PURE__ */ BigInt("0x7fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffed");
	ed25519_CURVE = /* @__PURE__ */ (() => ({
		p: ed25519_CURVE_p,
		n: BigInt("0x1000000000000000000000000000000014def9dea2f79cd65812631a5cf5d3ed"),
		h: _8n,
		a: BigInt("0x7fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffec"),
		d: BigInt("0x52036cee2b6ffe738cc740797779e89800700a4d4141d8ab75eb4dca135978a3"),
		Gx: BigInt("0x216936d3cd6e53fec0a4e231fdd6dc5c692cc7609525a7b2c9562d608f25d51a"),
		Gy: BigInt("0x6666666666666666666666666666666666666666666666666666666666666658")
	}))();
	ED25519_SQRT_M1 = /* @__PURE__ */ BigInt("19681161376707505956807079304988542015446066515923890162744021073123829784752");
	ed25519_Point = /* @__PURE__ */ edwards(ed25519_CURVE, { uvRatio });
	Fp = /* @__PURE__ */ (() => ed25519_Point.Fp)();
	Fn = /* @__PURE__ */ (() => ed25519_Point.Fn)();
	ed25519 = /* @__PURE__ */ ed({});
	ed25519ctx = /* @__PURE__ */ ed({ domain: ed25519_domain });
	ed25519ph = /* @__PURE__ */ ed({
		domain: ed25519_domain,
		prehash: sha512
	});
	ed25519_FROST = /* @__PURE__ */ (() => createFROST({
		name: "FROST-ED25519-SHA512-v1",
		Point: ed25519_Point,
		validatePoint: (p) => {
			p.assertValidity();
			if (!p.isTorsionFree()) throw new Error("bad point: not torsion-free");
		},
		hash: sha512,
		H2: ""
	}))();
	x25519 = /* @__PURE__ */ (() => {
		const P = ed25519_CURVE_p;
		const powPminus2 = (x) => {
			const { pow_p_5_8, b2 } = ed25519_pow_2_252_3(x);
			return mod(pow2(pow_p_5_8, _3n, P) * b2, P);
		};
		return montgomery({
			P,
			type: "x25519",
			powPminus2,
			adjustScalarBytes,
			scalarMultBase: (k) => {
				const kn = mod(k, ed25519_Point.Fn.ORDER);
				if (kn === _0n) return _0n;
				const p = ed25519_Point.BASE.multiply(kn);
				return mod((p.Z + p.Y) * powPminus2(mod(p.Z - p.Y, P)), P);
			}
		});
	})();
	ELL2_C1 = /* @__PURE__ */ (() => (ed25519_CURVE_p + _3n) / _8n)();
	ELL2_C2 = /* @__PURE__ */ (() => Fp.pow(_2n, ELL2_C1))();
	ELL2_C3 = /* @__PURE__ */ (() => Fp.sqrt(Fp.neg(Fp.ONE)))();
	ELL2_J = /* @__PURE__ */ BigInt(486662);
	ELL2_C1_EDWARDS = /* @__PURE__ */ (() => FpSqrtEven(Fp, Fp.neg(BigInt(486664))))();
	ed25519_hasher = /* @__PURE__ */ (() => createHasher(ed25519_Point, (scalars) => map_to_curve_elligator2_edwards25519(scalars[0]), {
		DST: "edwards25519_XMD:SHA-512_ELL2_RO_",
		encodeDST: "edwards25519_XMD:SHA-512_ELL2_NU_",
		p: ed25519_CURVE_p,
		m: 1,
		k: 128,
		expand: "xmd",
		hash: sha512
	}))();
	SQRT_M1 = ED25519_SQRT_M1;
	SQRT_AD_MINUS_ONE = /* @__PURE__ */ BigInt("25063068953384623474111414158702152701244531502492656460079210482610430750235");
	INVSQRT_A_MINUS_D = /* @__PURE__ */ BigInt("54469307008909316920995813868745141605393597292927456921205312896311721017578");
	ONE_MINUS_D_SQ = /* @__PURE__ */ BigInt("1159843021668779879193775521855586647937357759715417654439879720876111806838");
	D_MINUS_ONE_SQ = /* @__PURE__ */ BigInt("40440834346308536858101042469323190826248399146238708352240133220865137265952");
	invertSqrt = (number) => uvRatio(_1n, number);
	MAX_255B = /* @__PURE__ */ BigInt("0x7fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff");
	bytes255ToNumberLE = (bytes) => Fp.create(bytesToNumberLE(bytes) & MAX_255B);
	_RistrettoPoint = class _RistrettoPoint extends PrimeEdwardsPoint {
		static BASE = /* @__PURE__ */ (() => new _RistrettoPoint(ed25519_Point.BASE))();
		static ZERO = /* @__PURE__ */ (() => new _RistrettoPoint(ed25519_Point.ZERO))();
		static Fp = /* @__PURE__ */ (() => Fp)();
		static Fn = /* @__PURE__ */ (() => Fn)();
		constructor(ep) {
			super(ep);
		}
		/**
		* Create one Ristretto255 point from affine Edwards coordinates.
		* This wraps the internal Edwards representative directly and is not a
		* canonical ristretto255 decoding path.
		* Use `toBytes()` / `fromBytes()` if canonical ristretto255 bytes matter.
		*/
		static fromAffine(ap) {
			return new _RistrettoPoint(ed25519_Point.fromAffine(ap));
		}
		assertSame(other) {
			if (!(other instanceof _RistrettoPoint)) throw new Error("RistrettoPoint expected");
		}
		init(ep) {
			return new _RistrettoPoint(ep);
		}
		static fromBytes(bytes) {
			abytes(bytes, 32);
			const { a, d } = ed25519_CURVE;
			const s = bytes255ToNumberLE(bytes);
			if (!equalBytes(Fp.toBytes(s), bytes) || Fp.isOdd(s)) throw new Error("invalid ristretto255 encoding 1");
			const s2 = Fp.sqr(s);
			const u1 = Fp.add(_1n, Fp.mulN(a, s2));
			const u2 = Fp.sub(_1n, Fp.mulN(a, s2));
			const u1_2 = Fp.sqr(u1);
			const u2_2 = Fp.sqr(u2);
			const v = Fp.sub(Fp.mulN(Fp.mulN(a, d), u1_2), u2_2);
			const { isValid, value: I } = invertSqrt(Fp.mul(v, u2_2));
			const Dx = Fp.mul(I, u2);
			const Dy = Fp.mul(Fp.mulN(I, Dx), v);
			let x = Fp.mul(Fp.addN(s, s), Dx);
			if (Fp.isOdd(x)) x = Fp.neg(x);
			const y = Fp.mul(u1, Dy);
			const t = Fp.mul(x, y);
			if (!isValid || Fp.isOdd(t) || Fp.is0(y)) throw new Error("invalid ristretto255 encoding 2");
			return new _RistrettoPoint(new ed25519_Point(x, y, Fp.ONE, t));
		}
		/**
		* Converts ristretto-encoded string to ristretto point.
		* Described in [RFC9496](https://www.rfc-editor.org/rfc/rfc9496#name-decode).
		* @param hex - Ristretto-encoded 32 bytes. Not every 32-byte string is valid ristretto encoding
		*/
		static fromHex(hex) {
			return _RistrettoPoint.fromBytes(hexToBytes(hex));
		}
		/**
		* Encodes ristretto point to Uint8Array.
		* Described in [RFC9496](https://www.rfc-editor.org/rfc/rfc9496#name-encode).
		*/
		toBytes() {
			let { X, Y, Z, T } = this.ep;
			const u1 = Fp.mul(Fp.add(Z, Y), Fp.sub(Z, Y));
			const u2 = Fp.mul(X, Y);
			const u2sq = Fp.sqr(u2);
			const { value: invsqrt } = invertSqrt(Fp.mul(u1, u2sq));
			const D1 = Fp.mul(invsqrt, u1);
			const D2 = Fp.mul(invsqrt, u2);
			const zInv = Fp.mul(Fp.mulN(D1, D2), T);
			let D;
			if (Fp.isOdd(Fp.mul(T, zInv))) {
				let _x = Fp.mul(Y, SQRT_M1);
				let _y = Fp.mul(X, SQRT_M1);
				X = _x;
				Y = _y;
				D = Fp.mul(D1, INVSQRT_A_MINUS_D);
			} else D = D2;
			if (Fp.isOdd(Fp.mul(X, zInv))) Y = Fp.neg(Y);
			let s = Fp.mul(Fp.subN(Z, Y), D);
			if (Fp.isOdd(s)) s = Fp.neg(s);
			return Fp.toBytes(s);
		}
		/**
		* Compares two Ristretto points.
		* Described in [RFC9496](https://www.rfc-editor.org/rfc/rfc9496#name-equals).
		*/
		equals(other) {
			this.assertSame(other);
			const { X: X1, Y: Y1 } = this.ep;
			const { X: X2, Y: Y2 } = other.ep;
			const one = Fp.eql(Fp.mul(X1, Y2), Fp.mul(Y1, X2));
			const two = Fp.eql(Fp.mul(Y1, Y2), Fp.mul(X1, X2));
			return one || two;
		}
		is0() {
			return this.equals(_RistrettoPoint.ZERO);
		}
	};
	ristretto255 = /* @__PURE__ */ (() => {
		Object.freeze(_RistrettoPoint.BASE);
		Object.freeze(_RistrettoPoint.ZERO);
		Object.freeze(_RistrettoPoint.prototype);
		Object.freeze(_RistrettoPoint);
		return Object.freeze({ Point: _RistrettoPoint });
	})();
	ristretto255_hasher = /* @__PURE__ */ Object.freeze({
		Point: _RistrettoPoint,
		/**
		* Spec: https://www.rfc-editor.org/rfc/rfc9380.html#name-hashing-to-ristretto255. Caveats:
		* * There are no test vectors
		* * encodeToCurve / mapToCurve is undefined
		* * mapToCurve would be `calcElligatorRistrettoMap(scalars[0])`, not ristretto255_map!
		* * hashToScalar is undefined too, so we just use OPRF implementation
		* * We cannot re-use 'createHasher', because ristretto255_map is different algorithm/RFC
		(os2ip -> bytes255ToNumberLE)
		* * mapToCurve == calcElligatorRistrettoMap, hashToCurve == ristretto255_map
		* * hashToScalar is undefined in RFC9380 for ristretto, so we use the OPRF
		version here. Using `bytes255ToNumblerLE` will create a different result
		if we use `bytes255ToNumberLE` as os2ip
		* * current version is closest to spec.
		*/
		hashToCurve(msg, options) {
			const DST = options?.DST === void 0 ? "ristretto255_XMD:SHA-512_R255MAP_RO_" : options.DST;
			const xmd = expand_message_xmd(msg, DST, 64, sha512);
			return ristretto255_hasher.deriveToCurve(xmd);
		},
		hashToScalar(msg, options) {
			const DST = options?.DST === void 0 ? _DST_scalar : options.DST;
			const xmd = expand_message_xmd(msg, DST, 64, sha512);
			return Fn.create(bytesToNumberLE(xmd));
		},
		/**
		* HashToCurve-like construction based on RFC 9496 (Element Derivation).
		* Converts 64 uniform random bytes into a curve point.
		*
		* WARNING: This represents an older hash-to-curve construction from before
		* RFC 9380 was finalized.
		* It was later reused as a component in the newer
		* `hash_to_ristretto255` function defined in RFC 9380.
		*/
		deriveToCurve(bytes) {
			abytes(bytes, 64);
			const R1 = calcElligatorRistrettoMap(bytes255ToNumberLE(bytes.subarray(0, 32)));
			const R2 = calcElligatorRistrettoMap(bytes255ToNumberLE(bytes.subarray(32, 64)));
			return new _RistrettoPoint(R1.add(R2));
		}
	});
	ristretto255_oprf = /* @__PURE__ */ (() => createOPRF({
		name: "ristretto255-SHA512",
		Point: _RistrettoPoint,
		hash: sha512,
		hashToGroup: ristretto255_hasher.hashToCurve,
		hashToScalar: ristretto255_hasher.hashToScalar
	}))();
	ristretto255_FROST = /* @__PURE__ */ (() => createFROST({
		name: "FROST-RISTRETTO255-SHA512-v1",
		Point: _RistrettoPoint,
		validatePoint: (p) => {
			p.assertValidity();
		},
		hash: sha512
	}))();
	ED25519_TORSION_SUBGROUP = /* @__PURE__ */ Object.freeze([
		"0100000000000000000000000000000000000000000000000000000000000000",
		"c7176a703d4dd84fba3c0b760d10670f2a2053fa2c39ccc64ec7fd7792ac037a",
		"0000000000000000000000000000000000000000000000000000000000000080",
		"26e8958fc2b227b045c3f489f2ef98f0d5dfac05d3c63339b13802886d53fc05",
		"ecffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff7f",
		"26e8958fc2b227b045c3f489f2ef98f0d5dfac05d3c63339b13802886d53fc85",
		"0000000000000000000000000000000000000000000000000000000000000000",
		"c7176a703d4dd84fba3c0b760d10670f2a2053fa2c39ccc64ec7fd7792ac03fa"
	]);
}));
export { init_ed25519 as n, ed25519_exports as t };
