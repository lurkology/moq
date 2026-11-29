/**
 * Errors, including the code a peer reports when it resets a stream or closes the session.
 *
 * @module
 */
/** The nominal brand for session termination codes. */
declare const SESSION_CODE: unique symbol;
/** A code from the session termination registry. */
export type SessionCode = number & {
    readonly [SESSION_CODE]: true;
};
/**
 * Codes a peer sends when terminating the session, mirroring the Rust `Session`.
 *
 * Specified by moq-lite, which reuses moq-transport's codes unchanged. Call `SessionCode(code)`
 * to construct an application code in the 64+ range. {@link StreamCode} is the other registry,
 * and the two are disjoint, so the same integer means different things in each.
 *
 * Codes 32-47 are reserved: nothing is sent there, and the draft gives a received one no
 * meaning, so treat anything not listed below as an unspecified error rather than guessing.
 *
 * @public
 */
export declare const SessionCode: ((code: number) => SessionCode) & {
    /** Ending the session normally, with no error. */
    readonly Cancel: SessionCode;
    /** Something went wrong that isn't worth a dedicated code. */
    readonly Internal: SessionCode;
    /** The credentials don't grant the requested path or operation. Retrying will fail again. */
    readonly Unauthorized: SessionCode;
    /** A protocol rule was broken; the session is unusable. */
    readonly ProtocolViolation: SessionCode;
    /** A key-value pair was malformed or repeated more than allowed. */
    readonly KeyValueFormatting: SessionCode;
    /** The peer did not close within the GOAWAY drain deadline. */
    readonly GoawayTimeout: SessionCode;
    /** A control message took too long. */
    readonly Timeout: SessionCode;
    /** No version could be negotiated. */
    readonly Version: SessionCode;
};
/** The nominal brand for stream reset codes. */
declare const STREAM_CODE: unique symbol;
/** A code from the stream reset registry. */
export type StreamCode = number & {
    readonly [STREAM_CODE]: true;
};
/**
 * Codes a peer sends when resetting a stream, mirroring the Rust `Stream`.
 *
 * The counterpart to {@link SessionCode}, and a disjoint space: a stream reset of 0 is
 * {@link StreamCode.Internal}, not a cancellation ({@link StreamCode.Cancel} is 1). Call
 * `StreamCode(code)` to construct an application code in the 64+ range.
 *
 * Conditions the shared codes don't cover are assigned in moq-lite's own 48-63 range, so a
 * received one is the named code. 32 through 47 is reserved: nothing is sent there and a
 * received one is an unspecified error.
 *
 * @public
 */
export declare const StreamCode: ((code: number) => StreamCode) & {
    /** Something went wrong that isn't worth a dedicated code. */
    readonly Internal: StreamCode;
    /** The sender is done with this stream, not failing. A routine unsubscribe. */
    readonly Cancel: StreamCode;
    /** The content missed its delivery deadline. */
    readonly DeliveryTimeout: StreamCode;
    /** The session ended, taking this stream with it. */
    readonly SessionClosed: StreamCode;
    /** The session is going away (a GOAWAY was received). */
    readonly GoingAway: StreamCode;
    /** The reader fell too far behind and content was dropped to catch up. */
    readonly TooFarBehind: StreamCode;
    /** The track's content could not be parsed. */
    readonly MalformedTrack: StreamCode;
    /** The peer took too long to answer a control request. */
    readonly ControlTimeout: StreamCode;
    /** The requested broadcast or track does not exist at the peer. */
    readonly NotFound: StreamCode;
    /** The group was superseded by a newer one and dropped. */
    readonly Old: StreamCode;
    /** The group was dropped under memory pressure, so it can be re-fetched. */
    readonly Evicted: StreamCode;
    /** A frame declared a payload larger than the receiver accepts. */
    readonly FrameTooLarge: StreamCode;
    /** The publisher could serve this request but has no capacity for it now. */
    readonly NoCapacity: StreamCode;
    /** A group grew past its cache budget and was aborted. */
    readonly GroupTooLarge: StreamCode;
};
/**
 * An error the peer reported by closing the session, carrying its {@link SessionCode}.
 *
 * This surfaces on every transport, so catch this type rather than feature-detecting
 * `WebTransportError`, which a non-browser runtime never defines and the WebSocket fallback
 * never throws.
 *
 * ```ts
 * connection.error.subscribe((err) => {
 *   if (err instanceof Session && err.code === SessionCode.Unauthorized) {
 *     console.warn("server rejected the session");
 *   }
 * });
 * ```
 *
 * @public
 */
export declare class Session extends Error {
    /** The session code the peer sent, verbatim. */
    readonly code: SessionCode;
    constructor(code: SessionCode, options?: {
        cause?: unknown;
        reason?: string;
    });
}
/** Options for a {@link Stream}. */
export interface StreamOptions {
    /** The failure this one wraps. */
    cause?: unknown;
    /** The peer's human-readable reason, appended to the default message. */
    reason?: string;
    /** Replaces the default `remote error: <code>` text, for a condition raised locally. */
    message?: string;
}
/**
 * An error carrying a {@link StreamCode}: the code a peer sent when it reset a stream, or the
 * one this side sends when it resets one.
 *
 * This surfaces on every transport, so catch this type rather than feature-detecting
 * `WebTransportError`, which a non-browser runtime never defines and the WebSocket fallback
 * never throws. Local conditions with a code of their own subclass it ({@link TooFarBehind},
 * {@link FrameTooLarge}, {@link GroupTooLarge}, {@link NotFound}), so the same `code` check catches a condition
 * whether it was raised here or reported by the peer.
 *
 * ```ts
 * try {
 *   frame = await group.readFrame();
 * } catch (err) {
 *   if (err instanceof Stream && err.code === StreamCode.Cancel) return;
 *   throw err;
 * }
 * ```
 *
 * @public
 */
export declare class Stream extends Error {
    /** The stream code; moq-lite resets forward it verbatim. */
    readonly code: StreamCode;
    constructor(code: StreamCode, options?: StreamOptions);
}
/**
 * The reader asked for a frame the group never held, so the stream has a gap.
 *
 * Raised locally by a frame read, and decoded from a moq-lite peer's `TOO_FAR_BEHIND` reset, since a gap
 * reads the same either way.
 *
 * @public
 */
export declare class TooFarBehind extends Stream {
    constructor(options?: {
        cause?: unknown;
    });
}
/**
 * A frame is larger than a group can cache, so appending it would exceed the budget by itself.
 *
 * Raised locally by a frame write, and decoded from a moq-lite peer's `FRAME_TOO_LARGE` reset.
 * Mirrors the Rust `Error::FrameTooLarge`, which rejects the same frame before touching any state.
 *
 * @public
 */
export declare class FrameTooLarge extends Stream {
    constructor(options?: {
        cause?: unknown;
    });
}
/**
 * A write grew the group past its cache budget, so the group is aborted.
 *
 * Raised locally by a frame write, and decoded from a moq-lite peer's `GROUP_TOO_LARGE`
 * reset. Mirrors the Rust `Error::GroupTooLarge`.
 *
 * @public
 */
export declare class GroupTooLarge extends Stream {
    constructor(options?: {
        cause?: unknown;
    });
}
/**
 * The requested broadcast or track is not served here.
 *
 * @public
 */
export declare class NotFound extends Stream {
    constructor(what: string, options?: {
        cause?: unknown;
    });
}
/**
 * A peer's GOAWAY named a redirect the connection refuses, or one it could not parse.
 *
 * Terminal: the peer is leaving, so the connection stops rather than redialing the old
 * address. Mirrors the Rust `Error::RefusedRedirect`.
 *
 * @public
 */
export declare class RefusedRedirect extends Error {
    constructor(reason: string);
}
/**
 * A peer broke the protocol in a way the spec says must end the session.
 *
 * Thrown where the violation is detected, rather than handled there: a decoder has no session
 * to close. The dispatch that owns the session watches for it and closes, so a nonconforming
 * peer cannot repeat the violation on the next stream.
 *
 * @public
 */
export declare class ProtocolViolation extends Error {
    constructor(message: string, options?: {
        cause?: unknown;
    });
}
/** Package-internal compatibility names used by the wire implementation. */
export { Session as SessionError, Stream as StreamError, TooFarBehind as Lagged };
/** Package-internal compatibility name used by the wire implementation. */
export type StreamErrorOptions = StreamOptions;
/**
 * Format an error into a non-empty, human-readable string for logging.
 *
 * Safari always leaves `WebTransportError.message` blank, so a bare `err.message` degrades to
 * an empty string and the reason is lost. This falls back to the error type name and appends
 * the WebTransport `source` and application `streamErrorCode`, so the log line always says
 * something.
 */
export declare function reason(err: unknown): string;
//# sourceMappingURL=error.d.ts.map