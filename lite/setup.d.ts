/**
 * The lite-05+ SETUP message: each endpoint advertises its capabilities once, as the
 * sole message on a unidirectional Setup Stream ({@link DataType.Setup}), then closes it.
 *
 * @module
 */
import { type Hop } from "../hop.ts";
import { Reader, type Writer } from "../stream.ts";
import { type Version } from "./version.ts";
/**
 * The probe capability an endpoint advertises in SETUP.
 *
 * Monotonic: a higher level implies every lower one. An unknown (future) value
 * decodes as the highest level we understand, so a peer that gains a new level is
 * treated as at least {@link ProbeLevel.Increase}.
 */
export declare const ProbeLevel: {
    /** No probing. Equivalent to omitting the parameter. */
    readonly None: 0;
    /** The publisher can measure and periodically report its estimated bitrate. */
    readonly Report: 1;
    /** The publisher can additionally pad the connection (or send redundant data). */
    readonly Increase: 2;
};
/** A probe capability level. See {@link ProbeLevel}. */
export type ProbeLevel = (typeof ProbeLevel)[keyof typeof ProbeLevel];
/**
 * The direction a client intends to use the session for.
 *
 * A client advertises this in its SETUP so the server can reject a token that lacks the
 * matching scope during the handshake, instead of accepting a session that then silently
 * carries no media (a subscribe-only token used to publish, or vice versa). It only ever
 * narrows what the server grants, so it is not a security boundary: the server still
 * enforces the token's scope regardless.
 */
export declare const Role: {
    /** The client may do either, or declined to say. Equivalent to omitting the parameter. */
    readonly Both: 0;
    /** The client will publish tracks (ingest); the server must consume. */
    readonly Publisher: 1;
    /** The client will subscribe to tracks (egress); the server must publish. */
    readonly Subscriber: 2;
};
/** A session role. See {@link Role}. */
export type Role = (typeof Role)[keyof typeof Role];
/** The capabilities a {@link Setup} advertises. Each defaults to the wire default, which is the absence of the parameter. */
export interface SetupProps {
    /** See {@link Setup.probe}. Defaults to {@link ProbeLevel.None}. */
    probe?: ProbeLevel;
    /** See {@link Setup.path}. Omitted by default. */
    path?: string;
    /** See {@link Setup.role}. Defaults to {@link Role.Both}. */
    role?: Role;
    /** See {@link Setup.hop}. Omitted by default. */
    hop?: Hop;
}
/**
 * The SETUP message, sent once per endpoint on the unidirectional Setup Stream.
 *
 * lite-05+ only. The two endpoints' SETUP messages are independent: neither side
 * blocks on the peer's before opening other streams, but a stream whose encoding
 * depends on a negotiated capability (e.g. PROBE) must wait for it.
 */
export declare class Setup {
    #private;
    /** The probe capability this endpoint supports. {@link ProbeLevel.None} when absent. */
    probe: ProbeLevel;
    /**
     * The request path, for transports that carry no request URI (native QUIC, qmux over
     * TCP/TLS, unix sockets), with `?` and the URI query appended when there is one. Sent
     * only by the client; a server never sends one and a relay never forwards it.
     * `undefined` on URI-carrying bindings such as WebTransport, where sending one is a
     * protocol violation. An empty string means the same as `undefined`.
     */
    path?: string;
    /**
     * The client's intended {@link Role}. `Both` is sent as the absence of the parameter, so
     * a client that never sets it decodes back to `Both`. Sent only by the client; a server
     * never sends one and a relay never forwards it.
     */
    role: Role;
    /**
     * This endpoint's Hop ID. The peer uses it to filter announcements and
     * subscriptions whose route flows through this endpoint (lite-06 removed the
     * per-stream `exclude_hop` in its favor). `undefined` when the endpoint declares
     * no identity; a wire value of 0 decodes the same way.
     */
    hop?: Hop;
    constructor({ probe, path, role, hop }?: SetupProps);
    /** Encode the SETUP message with its size prefix. Throws on pre-lite-05 versions. */
    encode(w: Writer, version: Version): Promise<void>;
    /** Decode a SETUP message with its size prefix. Throws on pre-lite-05 versions. */
    static decode(r: Reader, version: Version): Promise<Setup>;
}
//# sourceMappingURL=setup.d.ts.map