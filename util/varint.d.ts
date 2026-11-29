/**
 * The upper half of the last value decoded or split. Each returns its lower half and leaves the
 * upper one here rather than allocating a pair; read it before the next call.
 */
export declare const parts: {
    hi: number;
};
/** Split a non-negative integer of up to 64 bits, returning the lower half. The encoder bounds it. */
export declare function split(v: number | bigint): number;
/** The size of a QUIC varint, from its first byte. */
export declare function peekQuic(first: number): number;
/** Decode a QUIC varint of `size` bytes at `o`, returning the lower half and setting `parts.hi`. The bytes must be there. */
export declare function readQuic(buf: Uint8Array, o: number, size: number): number;
/** The size of `hi`/`lo` as a QUIC varint, throwing at 2^62 or above. */
export declare function lengthQuic(hi: number, lo: number): number;
/** Encode a QUIC varint of {@link lengthQuic} `size` at the start of `dst`. */
export declare function writeQuic(dst: Uint8Array, hi: number, lo: number, size: number): void;
/** The size of a leading-ones varint, from its first byte. */
export declare function peekLeadingOnes(first: number): number;
/** Decode a leading-ones varint of `size` bytes at `o`, returning the lower half and setting `parts.hi`. The bytes must be there. */
export declare function readLeadingOnes(buf: Uint8Array, o: number, size: number): number;
/**
 * The size of `hi`/`lo` as a leading-ones varint, in its shortest form. The 7-byte form is skipped:
 * draft-17 rejects it, and the 8-byte form is valid everywhere.
 */
export declare function lengthLeadingOnes(hi: number, lo: number): number;
/** Encode a leading-ones varint of {@link lengthLeadingOnes} `size` at the start of `dst`. */
export declare function writeLeadingOnes(dst: Uint8Array, hi: number, lo: number, size: number): void;
//# sourceMappingURL=varint.d.ts.map