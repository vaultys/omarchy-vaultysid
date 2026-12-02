import { n as __esmMin } from "./rolldown-runtime-TCK6c26A.mjs";
/*! noble-curves - MIT License (c) 2022 Paul Miller (paulmillr.com) */
/**
* Validates that a flag is boolean.
* @param value - Value to validate.
* @param title - Optional field name.
* @returns Original value.
* @throws On wrong argument types. {@link TypeError}
* @example
* Reject non-boolean option flags early.
*
* ```ts
* abool(true);
* ```
*/
function abool(value, title = "") {
	if (typeof value !== "boolean") {
		const prefix = title && `"${title}" `;
		throw new TypeError(prefix + "expected boolean, got type=" + typeof value);
	}
	return value;
}
var init_utils = __esmMin((() => {}));
function checkU32(n) {
	if (!Number.isSafeInteger(n) || n < 0 || n > 4294967295) throw new Error("wrong u32 integer:" + n);
	return n;
}
/**
* Checks if integer is in form of `1 << X`.
* @param x - Integer to inspect.
* @returns `true` when the value is a power of two.
* @throws If `x` is not a valid unsigned 32-bit integer. {@link Error}
* @example
* Validate that an FFT size is a power of two.
*
* ```ts
* isPowerOfTwo(8);
* ```
*/
function isPowerOfTwo(x) {
	checkU32(x);
	return (x & x - 1) === 0 && x !== 0;
}
/**
* @param n - Value to reverse.
* @param bits - Number of bits to use.
* @returns Bit-reversed integer.
* @throws If `n` is not a valid unsigned 32-bit integer. {@link Error}
* @example
* Reverse the low `bits` bits of one index.
*
* ```ts
* reverseBits(3, 3);
* ```
*/
function reverseBits(n, bits) {
	checkU32(n);
	if (!Number.isSafeInteger(bits) || bits < 0 || bits > 32) throw new Error(`expected integer 0 <= bits <= 32, got ${bits}`);
	let reversed = 0;
	for (let i = 0; i < bits; i++, n >>>= 1) reversed = reversed << 1 | n & 1;
	return reversed >>> 0;
}
/**
* Similar to `bitLen(x)-1` but much faster for small integers, like indices.
* @param n - Input value.
* @returns Base-2 logarithm. For `n = 0`, the current implementation returns `-1`.
* @throws If `n` is not a valid unsigned 32-bit integer. {@link Error}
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
/**
* Moves lowest bit to highest position, which at first step splits
* array on even and odd indices, then it applied again to each part,
* which is core of fft
* @param values - Mutable coefficient array.
* @returns Mutated input array.
* @throws If the array length is not a positive power of two. {@link Error}
* @example
* Reorder coefficients into bit-reversed order in place.
*
* ```ts
* const values = Uint8Array.from([0, 1, 2, 3]);
* bitReversalInplace(values);
* ```
*/
function bitReversalInplace(values) {
	const n = values.length;
	if (!isPowerOfTwo(n)) throw new Error("expected positive power-of-two length, got " + n);
	const bits = log2(n);
	for (let i = 0; i < n; i++) {
		const j = reverseBits(i, bits);
		if (i < j) {
			const tmp = values[i];
			values[i] = values[j];
			values[j] = tmp;
		}
	}
	return values;
}
var FFTCore;
var init_fft = __esmMin((() => {
	FFTCore = (F, coreOpts) => {
		const { N, roots, dit, invertButterflies = false, skipStages = 0, brp = true } = coreOpts;
		const bits = log2(N);
		if (!isPowerOfTwo(N)) throw new Error("FFT: Polynomial size should be power of two");
		if (roots.length !== N) throw new Error(`FFT: wrong roots length: expected ${N}, got ${roots.length}`);
		const isDit = dit !== invertButterflies;
		return (values) => {
			if (values.length !== N) throw new Error("FFT: wrong Polynomial length");
			if (dit && brp) bitReversalInplace(values);
			for (let i = 0, g = 1; i < bits - skipStages; i++) {
				const s = dit ? i + 1 + skipStages : bits - i;
				const m = 1 << s;
				const m2 = m >> 1;
				const stride = N >> s;
				for (let k = 0; k < N; k += m) for (let j = 0, grp = g++; j < m2; j++) {
					const rootPos = invertButterflies ? dit ? N - grp : grp : j * stride;
					const i0 = k + j;
					const i1 = k + j + m2;
					const omega = roots[rootPos];
					const b = values[i1];
					const a = values[i0];
					if (isDit) {
						const t = F.mul(b, omega);
						values[i0] = F.add(a, t);
						values[i1] = F.sub(a, t);
					} else if (invertButterflies) {
						values[i0] = F.add(b, a);
						values[i1] = F.mul(F.sub(b, a), omega);
					} else {
						values[i0] = F.add(a, b);
						values[i1] = F.mul(F.sub(a, b), omega);
					}
				}
			}
			if (!dit && brp) bitReversalInplace(values);
			return values;
		};
	};
}));
export { init_utils as a, abool as i, init_fft as n, reverseBits as r, FFTCore as t };
