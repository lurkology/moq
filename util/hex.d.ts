/**
 * Decode a hex string (with optional `0x` prefix) into bytes.
 *
 * Throws on anything that isn't hex. Catalog binary fields (`description`) are hex while the CMAF
 * `init` segment is base64, so a base64 value reaches this often enough to be worth rejecting
 * loudly: `parseInt` stops at the first bad character rather than failing, so `"AU"` would decode
 * to `0x0a` and hand the decoder a plausible-looking buffer of garbage.
 */
export declare function toBytes(hex: string): Uint8Array<ArrayBuffer>;
/** Encode bytes as a lowercase hex string. */
export declare function fromBytes(bytes: Uint8Array): string;
//# sourceMappingURL=hex.d.ts.map