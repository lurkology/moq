/** 2^32, the weight of the upper half. */
export declare const POW32 = 4294967296;
/** Join two halves into a `number`, throwing if it is above `Number.MAX_SAFE_INTEGER` rather than rounding. */
export declare function toNumber(hi: number, lo: number): number;
/** Join two halves into a bigint, exact up to 64 bits. */
export declare function toBigInt(hi: number, lo: number): bigint;
/**
 * An unsigned 64-bit integer, held as two 32-bit halves so it encodes and decodes without a BigInt.
 * Converting to a `number` throws past 2^53 rather than rounding.
 */
export declare class U64 {
    /** The value 0. */
    static readonly ZERO: U64;
    /** The largest value, 2^64 - 1. */
    static readonly MAX: U64;
    /** The upper 32 bits. */
    readonly hi: number;
    /** The lower 32 bits. */
    readonly lo: number;
    /** Join the upper and lower 32 bits, throwing if either is not a u32. */
    constructor(hi: number, lo: number);
    /** Convert a non-negative safe integer, throwing on anything else. */
    static fromNumber(v: number): U64;
    /** Convert a bigint, throwing unless it is in [0, 2^64). */
    static fromBigInt(v: bigint): U64;
    /** Convert to a `number`, throwing if it is above `Number.MAX_SAFE_INTEGER`. */
    toNumber(): number;
    /** Convert to a bigint, exactly. */
    toBigInt(): bigint;
    /** The value in decimal. */
    toString(): string;
    /** Negative if this is less than `other`, zero if equal, positive if greater. */
    compare(other: U64): number;
    /** Whether this equals `other`. */
    equals(other: U64): boolean;
    /** This plus a non-negative safe integer, throwing if the sum reaches 2^64. */
    add(delta: number): U64;
}
//# sourceMappingURL=u64.d.ts.map