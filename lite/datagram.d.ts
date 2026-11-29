import type { Version } from "./version.ts";
/**
 * A QUIC datagram body: `subscribe (i) | sequence (i) | timestamp (i) | payload (b)`.
 *
 * The payload runs to the datagram boundary, so unlike a size-prefixed lite message there is no
 * inner length prefix. Mirrors the Rust `lite::Datagram`; the model counterpart is
 * {@link Datagram} in `../datagram.ts`.
 */
export declare class Datagram {
    /** Subscribe ID this datagram is delivered on. */
    subscribe: bigint;
    /** Group sequence number (shared with the track's group namespace). */
    sequence: number;
    /** Absolute presentation timestamp, in the track's negotiated timescale. */
    timestamp: number;
    /** The frame payload, delimited by the datagram boundary. */
    payload: Uint8Array;
    constructor(subscribe: bigint, sequence: number, timestamp: number, payload: Uint8Array);
    /** Encode the body to a single `Uint8Array` (no length prefix; the datagram boundary delimits it). */
    encode(version: Version): Uint8Array;
    /** Decode a datagram body from the raw bytes of one QUIC datagram. */
    static decode(data: Uint8Array, version: Version): Promise<Datagram>;
}
//# sourceMappingURL=datagram.d.ts.map