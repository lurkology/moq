import type { Consumer as OriginConsumer, Producer as OriginProducer } from "../origin.ts";
import * as Time from "../time.ts";
import type { Established } from "./established.ts";
/** Tuning for the WebSocket fallback used when WebTransport is unavailable or loses the connect race. */
export interface WebSocketProps {
    /** Enable the WebSocket fallback. Defaults to `false`: the relay we use has no WebSocket endpoint. */
    enabled?: boolean;
    /** Use a different URL than WebTransport. By default, `https` maps to `wss` and `http` to `ws`. */
    url?: URL;
    /**
     * The delay in milliseconds before attempting the WebSocket fallback (default: 500).
     * If WebSocket won the previous race for a given URL, this is 0.
     */
    delay?: Time.Milli;
}
/**
 * A server certificate hash used to pin a self-signed server, one entry of
 * `serverCertificateHashes`. Unlike the DOM type, `value` also accepts a hex string (the
 * format moq servers report via their certificate fingerprints), decoded automatically.
 */
export interface CertificateHash {
    /** The hash algorithm. Defaults to `sha-256` (the only supported value). */
    algorithm?: "sha-256";
    /** The certificate hash: raw bytes or a hex string. */
    value: BufferSource | string;
}
/** WebTransport options extended with friendlier certificate pinning (hex hashes or a raw certificate). */
export interface WebTransportProps extends Omit<WebTransportOptions, "serverCertificateHashes"> {
    /**
     * Pin the server to one or more certificate hashes. Each `value` may be raw
     * bytes or a hex string; the algorithm defaults to `sha-256`.
     */
    serverCertificateHashes?: CertificateHash[];
    /**
     * Pin the server by supplying its certificate directly; the SHA-256 hash is
     * computed for you. Accepts a PEM string or raw DER bytes. Use this when you
     * have the certificate but not its precomputed fingerprint.
     */
    serverCertificate?: string | BufferSource;
}
/** Options for {@link connect}. */
export interface ConnectProps {
    /** The relay URL. */
    url: URL;
    /** WebTransport options. */
    webtransport?: WebTransportProps;
    /** WebSocket (fallback) options. */
    websocket?: WebSocketProps;
    /**
     * Use a pre-existing WebTransport session instead of connecting; skips the
     * WebTransport/WebSocket race. The publisher acquires the session's datagram
     * writer lock (`datagrams.writable.getWriter()`) for the session's lifetime,
     * so the caller must not hold it. Aborting via {@link ConnectProps.signal}
     * closes this session, so don't share one you intend to reuse afterwards.
     */
    transport?: WebTransport;
    /**
     * Whether the relay supports broadcast discovery; see {@link Established.discovery}.
     * Defaults to true.
     */
    discovery?: boolean;
    /**
     * The origin whose broadcasts the session announces and serves to the peer. Omit to
     * publish nothing.
     *
     * The origin is borrowed, not owned: closing the session leaves its broadcasts alone,
     * and the same origin can back several sessions (or successive reconnects), each
     * announcing the table for as long as it lasts.
     */
    publish?: OriginConsumer;
    /**
     * The origin the session feeds with the peer's announced broadcasts. Omit to discover
     * nothing.
     *
     * Everything the peer announces appears in the origin's table for the session's
     * lifetime, consumable by path; the entries retract when the session dies. Pass the
     * producer behind {@link ConnectProps.publish} to route both directions through one
     * origin: a locally published path is then served back to local consumers directly, and
     * the session still never announces the peer's own broadcasts back to it.
     */
    consume?: OriginProducer;
    /**
     * Aborts the connection attempt with the signal's reason. An already-aborted
     * signal rejects before anything opens, and aborting after the connection is
     * established has no effect. Use `AbortSignal.timeout(ms)` for a deadline.
     */
    signal?: AbortSignal;
}
/**
 * Establishes a connection to a MOQ server.
 *
 * @param url - The URL of the server to connect to
 * @param props - Connection options
 * @returns A promise that resolves to an established session
 */
export declare function connect({ url, ...props }: ConnectProps): Promise<Established>;
/**
 * Compute the SHA-256 hash of a certificate, the value `serverCertificateHashes`
 * pins. Accepts a PEM string or raw DER bytes. Matches the hex fingerprints a moq
 * server reports, so `Hex.fromBytes(await certificateHash(pem))` round-trips.
 */
export declare function certificateHash(cert: string | BufferSource): Promise<Uint8Array<ArrayBuffer>>;
//# sourceMappingURL=connect.d.ts.map