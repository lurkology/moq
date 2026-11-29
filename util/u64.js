// An unsigned 64-bit integer as two u32 halves, so nothing on the hot path needs a BigInt.
// Package-internal. Varints are only its wire encoding; see ./varint.ts.
/** 2^32, the weight of the upper half. */
export const POW32 = 0x1_0000_0000;
// An upper half at or above this is past `Number.MAX_SAFE_INTEGER`.
const SAFE_HI = 2 ** 21;
/** Join two halves into a `number`, throwing if it is above `Number.MAX_SAFE_INTEGER` rather than rounding. */
export function toNumber(hi, lo) {
    if (hi >= SAFE_HI)
        throw new RangeError(`value larger than 53-bits: ${toBigInt(hi, lo)}`);
    return hi * POW32 + lo;
}
/** Join two halves into a bigint, exact up to 64 bits. */
export function toBigInt(hi, lo) {
    return hi === 0 ? BigInt(lo) : (BigInt(hi) << 32n) | BigInt(lo);
}
/**
 * An unsigned 64-bit integer, held as two 32-bit halves so it encodes and decodes without a BigInt.
 * Converting to a `number` throws past 2^53 rather than rounding.
 */
export class U64 {
    /** The value 0. */
    static ZERO = new U64(0, 0);
    /** The largest value, 2^64 - 1. */
    static MAX = new U64(POW32 - 1, POW32 - 1);
    /** The upper 32 bits. */
    hi;
    /** The lower 32 bits. */
    lo;
    /** Join the upper and lower 32 bits, throwing if either is not a u32. */
    constructor(hi, lo) {
        if (!Number.isInteger(hi) || hi < 0 || hi >= POW32)
            throw new RangeError(`invalid upper half: ${hi}`);
        if (!Number.isInteger(lo) || lo < 0 || lo >= POW32)
            throw new RangeError(`invalid lower half: ${lo}`);
        this.hi = hi;
        this.lo = lo;
    }
    /** Convert a non-negative safe integer, throwing on anything else. */
    static fromNumber(v) {
        if (!Number.isSafeInteger(v) || v < 0)
            throw new RangeError(`invalid u64: ${v}`);
        return new U64(Math.floor(v / POW32), v >>> 0);
    }
    /** Convert a bigint, throwing unless it is in [0, 2^64). */
    static fromBigInt(v) {
        if (v < 0n || v >> 64n)
            throw new RangeError(`invalid u64: ${v}`);
        return new U64(Number(v >> 32n), Number(v & 0xffffffffn));
    }
    /** Convert to a `number`, throwing if it is above `Number.MAX_SAFE_INTEGER`. */
    toNumber() {
        return toNumber(this.hi, this.lo);
    }
    /** Convert to a bigint, exactly. */
    toBigInt() {
        return toBigInt(this.hi, this.lo);
    }
    /** The value in decimal. */
    toString() {
        return this.hi < SAFE_HI ? String(this.hi * POW32 + this.lo) : this.toBigInt().toString();
    }
    /** Negative if this is less than `other`, zero if equal, positive if greater. */
    compare(other) {
        return this.hi - other.hi || this.lo - other.lo;
    }
    /** Whether this equals `other`. */
    equals(other) {
        return this.hi === other.hi && this.lo === other.lo;
    }
    /** This plus a non-negative safe integer, throwing if the sum reaches 2^64. */
    add(delta) {
        if (!Number.isSafeInteger(delta) || delta < 0)
            throw new RangeError(`invalid delta: ${delta}`);
        const lo = this.lo + (delta >>> 0);
        const hi = this.hi + Math.floor(delta / POW32) + (lo >= POW32 ? 1 : 0);
        if (hi >= POW32)
            throw new RangeError(`overflow, ${this} + ${delta} exceeds 64 bits`);
        return new U64(hi, lo >>> 0);
    }
}
//# sourceMappingURL=u64.js.map