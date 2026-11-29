/**
 * Track role handles: a live stream of groups (and best-effort datagrams) within a broadcast.
 *
 * @module
 */
import { type GetPromise, type Getter } from "@moq/signals";
import type { Datagram } from "./datagram.ts";
import { type Frame, type Consumer as GroupConsumer, Producer as GroupProducer } from "./group.ts";
import { Milli, Timescale, type Timestamp } from "./time.ts";
export type { Datagram } from "./datagram.ts";
/** Default {@link Info.maxAge} window (milliseconds) when the publisher does not set one. */
export declare const DEFAULT_MAX_AGE_MS: Milli;
/** A position within a track: a group's sequence and a frame's index inside it. */
export interface Location {
    /** The group's sequence number within the track. */
    group: number;
    /** The frame's index within that group. */
    frame: number;
}
/**
 * A track's immutable publisher properties, fixed for the lifetime of the track.
 *
 * A producer declares these once (via {@link Request.accept} or
 * {@link Producer.accept}); a consumer awaits them via {@link Subscriber.info}
 * (resolved from the wire TRACK_INFO on lite-05+). They map 1:1 onto TRACK_INFO.
 */
export interface Info {
    /**
     * Units per second for this track's frame timestamps (reported in TRACK_INFO on
     * Lite05+). Defaults to milliseconds; set it finer (e.g. {@link Timescale.MICRO})
     * for media that needs sub-millisecond timing.
     */
    timescale: Timescale;
    /**
     * Publisher Max Age: the maximum age (milliseconds) of a non-latest group before
     * the publisher evicts it. Reported in TRACK_INFO (Lite05+) so relays re-serve with the
     * same bound. The publisher-side half of the budget a subscriber sets for itself.
     * Rounded up to a whole millisecond by {@link infoDefaults}, which refuses a negative
     * or non-finite value and a result past `Number.MAX_SAFE_INTEGER`.
     */
    maxAge: Milli;
    /** Tie-break priority between subscriptions of equal subscriber priority (`0..=255`, higher first). Defaults to `127`. */
    priority: number;
}
/** Fill in any unset {@link Info} fields with their defaults. */
export declare function infoDefaults(info?: Partial<Info>): Info;
/** An explicitly included or excluded group sequence. */
export type Bound = {
    included: number;
    excluded?: never;
} | {
    excluded: number;
    included?: never;
};
/** Group limits; an omitted endpoint is unbounded. */
export interface Groups {
    /** The first group boundary. */
    start?: Bound;
    /** The last group boundary. */
    end?: Bound;
}
/**
 * Per-subscription options, requested when a subscription opens and adjustable later via
 * {@link Subscriber.update}. Mirrors the Rust `Subscription`.
 */
export interface Subscription {
    /** Delivery priority relative to this session's other subscriptions (`0..=255`). Defaults to `0`. */
    priority?: number;
    /**
     * Maximum age (milliseconds) of a non-latest group before it is skipped. Defaults to `0`.
     * Rounded up to a whole millisecond, so a value derived from a measurement is never
     * shortened. A negative or non-finite value, or one past `Number.MAX_SAFE_INTEGER`
     * after rounding, is refused.
     */
    maxAge?: Milli;
    /**
     * The lowest group the publisher may deliver (a floor), or omit for none.
     *
     * A floor, not a request: only {@link maxAge} asks for data, and the floor bounds how
     * far back it may reach. Omitting it and a floor of 0 mean the same thing, and a floor
     * above the live edge simply waits there (a resumed subscription naming where it left
     * off).
     */
    groups?: Groups;
}
/**
 * A request for a track the peer wants, delivered to the publishing wire layer.
 *
 * Created internally by the broadcast when a subscription (or info lookup) needs a track
 * served; answer it with {@link accept} or {@link reject}.
 *
 * @public
 */
export declare class Request {
    #private;
    /** The requested track name. */
    readonly name: string;
    private constructor();
    /** The aggregate subscription requested for this track. */
    get subscription(): Readonly<Subscription>;
    /** The subscriber's priority for this track. */
    get priority(): number;
    /** Accept the request, committing the track's immutable {@link Info}. */
    accept(info?: Partial<Info>): Producer;
    /** Reject the request, closing the track optionally with an error. */
    reject(err?: Error): void;
}
/** Options for {@link Consumer.fetchGroup}. */
export interface FetchGroupOptions {
    /** Delivery priority for the fetch stream. Defaults to `0`. */
    priority?: number;
    /**
     * Abandons this fetch, rejecting with the signal's reason. Concurrent fetches of the same
     * group share one stream, cancelled only once every caller has left. An already-aborted
     * signal rejects before anything is sent, and aborting after the group resolves has no
     * effect; close the group instead.
     */
    signal?: AbortSignal;
}
/**
 * A lazy handle to a track on a consumed broadcast.
 *
 * @public
 */
export declare class Consumer {
    #private;
    /** The track name. */
    readonly name: string;
    private constructor();
    /**
     * Open a live subscription to the track.
     *
     * The cursor starts at the group the subscription named (its floor), or 0.
     * {@link Subscription.maxAge} is what asks for data: delivery skips everything above
     * the floor that the budget convicts, so the default budget of zero delivers only the
     * latest group and a larger one reaches back over what it can still use.
     */
    subscribe(options?: Subscription): Subscriber;
    /** Fetch the track's immutable publisher properties without subscribing. */
    info(): Promise<Info>;
    /** Fetch a single group by sequence without holding a live subscription. */
    fetchGroup(sequence: number, options?: FetchGroupOptions): Promise<GroupConsumer>;
}
/**
 * The write side of a track, mirroring the Rust `Producer`.
 *
 * A producer is a fan-out source: every {@link subscribe} (including each wire
 * subscription the publisher serves from it) gets an independent
 * {@link Subscriber} that receives a full copy of the groups, each with its own
 * read cursor. Groups are mirrored into every live subscriber and retained for the
 * track's `maxAge` window so a late subscriber replays the recent groups.
 *
 * Obtained from {@link Request.accept} (the wire asks the application for a track to
 * serve) or constructed directly for an in-process track.
 */
export declare class Producer {
    #private;
    /** The track name. */
    readonly name: string;
    constructor(name: string);
    /**
     * Resolve this track's immutable publisher properties, committed at accept time.
     * Rejects if the track is closed before the properties are known.
     */
    info(): Promise<Info>;
    /**
     * Publisher priority from the committed {@link Info}, or the default before {@link accept}.
     *
     * Higher is served first. Hang publishers set this from `Catalog.PRIORITY` so
     * audio outranks video on the wire and in the bandwidth allocator.
     */
    get priority(): number;
    /**
     * Settles once the track closes: `null` on a clean close, or the abort {@link Error}.
     * Peek it synchronously (`undefined` while open), observe it reactively, or `await` it.
     */
    get closed(): GetPromise<Error | null>;
    /**
     * The aggregate subscription across live subscribers, or `undefined` when there are none.
     * The wire layer watches this to emit SUBSCRIBE_UPDATE.
     */
    get subscription(): Getter<Subscription | undefined>;
    /** Commit the immutable publisher properties, resolving {@link info}. Returns `this`. */
    accept(info?: Partial<Info>): this;
    /**
     * An independent {@link Subscriber} reading this track's groups.
     *
     * Its cursor starts at the group the subscription named (its floor), or 0.
     * {@link Subscription.maxAge} is what asks for data: delivery skips everything above
     * the floor that the budget convicts, so the default budget of zero delivers only the
     * latest group and a larger one reaches back over what it can still use.
     */
    subscribe(options?: Subscription): Subscriber;
    /**
     * Whether the track currently has any subscribers.
     *
     * Watch it (`effect.get` / `.peek()`) to drive on-demand work: a publisher can start and stop
     * capture with demand, and the consumer wire watches it to tear an idle upstream subscription
     * down instead of downloading to nobody. Pairs with {@link unused}. Mirrors the Rust `Demand`.
     */
    get used(): Getter<boolean>;
    /** Resolves once the track has no subscribers (or has closed). Await it to react to demand ending. */
    unused(): Promise<void>;
    /** Append a new group with the next sequence number. */
    appendGroup(): GroupProducer;
    /**
     * Insert an existing group into the track.
     *
     * Throws on a sequence that is still cached: a live duplicate would fan out to every
     * subscriber twice. An aborted incarnation is evicted so a fresh group can serve the
     * sequence again. Best effort (mirrors Rust): nothing remembers a sequence whose cache
     * entry is already gone, so a long-evicted sequence is accepted as new.
     */
    writeGroup(group: GroupProducer): void;
    /**
     * Append a datagram with the next sequence number, returning the assigned sequence.
     *
     * A datagram is delivered best-effort over a single QUIC datagram, parallel to the track's
     * groups but drawing from the same sequence namespace (interleaving with {@link appendGroup}
     * never reuses a number). The payload must fit the negotiated transport datagram size minus
     * a small header; an oversize payload is dropped at each hop (there is no group fallback), so
     * keep datagram payloads small (e.g. a single audio frame). Datagrams are never delivered
     * over IETF moq-transport or stream-only transports (the WebSocket fallback). A payload over
     * 65535 bytes (the QUIC datagram frame ceiling) throws. An origin publisher uses this; a
     * relay preserving upstream numbering uses {@link insertDatagram}.
     */
    appendDatagram(timestamp: Timestamp, payload: Uint8Array): number;
    /**
     * Insert a datagram with an explicit sequence number.
     *
     * Preserves the supplied sequence (advancing the shared counter if needed) so a relay can
     * forward a datagram without renumbering it. The size limits of {@link appendDatagram}
     * apply. Most origin publishers want {@link appendDatagram} instead.
     */
    insertDatagram(sequence: number, timestamp: Timestamp, payload: Uint8Array): void;
    /**
     * Declare the track's exclusive end, possibly ahead of the live edge, mirroring the Rust
     * `finish_at`.
     *
     * `final` is the first sequence that will never be produced, so a track whose last group
     * is 89 finishes at 90. Groups and datagrams below it are still accepted; anything at or
     * above it is refused. Unlike {@link close} it is not terminal: call `close()` once the
     * remaining groups are written. Throws if the track is closed, already has an end, or
     * `final` is at or below a sequence already produced.
     */
    finishAt(final: number): void;
    /**
     * Close the track and every subscriber, mirroring the abort to their groups. Idempotent.
     *
     * A clean close keeps the end {@link finishAt} declared, or declares one past the highest
     * sequence produced; an abort ends without one. Subscribers still draining get the
     * finished groups first, then the end or the abort. An abort after the declared end
     * settled (reached, with every group below it finished) is a clean close. The groups
     * left behind still age out after the track's `maxAge`, so a stale subscriber can't pin
     * them.
     */
    close(abort?: Error): void;
    /** Append a frame as its own single-frame group. */
    writeFrame(frame: Frame): void;
    /** Appends a string to the track as its own single-frame group. */
    writeString(str: string): void;
    /** Appends a JSON value to the track as its own single-frame group. */
    writeJson(json: unknown): void;
    /** Appends a boolean to the track as its own single-frame group. */
    writeBool(bool: boolean): void;
}
/**
 * The read side of a live track subscription, mirroring the Rust `Subscriber`.
 *
 * Obtained from `Broadcast.Consumer.subscribe` / `Track.Consumer.subscribe`, or from
 * {@link Producer.subscribe} for an in-process track. Reads the groups a
 * {@link Producer} on the same underlying state writes.
 */
export declare class Subscriber {
    #private;
    /** The track name. */
    readonly name: string;
    private constructor();
    /**
     * Resolve this track's immutable publisher properties.
     *
     * Resolves once the wire layer commits the TRACK_INFO it received (lite-05+) or
     * defaults (older drafts), so awaiting it never yields a placeholder. Rejects if
     * the track is closed before the properties are known (e.g. a rejected subscription).
     */
    info(): Promise<Info>;
    /** Settles once the track closes; see {@link Producer.closed}. */
    get closed(): GetPromise<Error | null>;
    /** This subscriber's current options, including defaults and the last {@link update}. */
    get subscription(): Getter<Subscription | undefined>;
    /** Return the latest group sequence observed on this track, if any. */
    latest(): number | undefined;
    /**
     * The track's exclusive final boundary: the end {@link Producer.finishAt} declared, which
     * can be ahead of the live edge, or one past the highest sequence produced once the
     * producer closes cleanly (0 for a track that produced none). Groups and datagrams share
     * the sequence namespace, so this can exceed `latest() + 1`. Undefined until declared,
     * and after an abort that declared none.
     */
    final(): number | undefined;
    /**
     * Resolve with the track's exclusive final boundary once it is known, mirroring the Rust
     * `finished`.
     *
     * Resolves as soon as the end is declared, which may be ahead of the live edge, so it
     * says nothing about every group having arrived: read until the cursor returns
     * `undefined` for that. Rejects with the abort, or if the track closes without an end.
     */
    finished(): Promise<number>;
    /**
     * The newest frame this track has produced, or `undefined` while it has none.
     *
     * Read from the groups buffered for this subscriber, so nothing is consumed. A newest
     * group that has no frames yet falls back to the newest older group that does. It
     * reads as `undefined` once the newest group has been evicted or received: what is
     * left can no longer say where the edge is.
     */
    largest(): Location | undefined;
    /** Limit subsequent reads to these groups and return this reader for chaining. */
    withGroups(groups: Groups): this;
    /**
     * Limit subsequent reads without rewinding read progress or changing the wire request.
     * An omitted start preserves the current floor; an omitted end removes the cap.
     * Raising the end makes unread buffered groups available again.
     */
    setGroups(groups: Groups): void;
    /** Close the track (optionally with an error), closing any pending groups. Idempotent. */
    close(abort?: Error): void;
    /**
     * Receive every group on this track exactly once, as it becomes available.
     *
     * Groups may arrive out of order or with gaps due to network conditions; unlike
     * {@link Ordered.nextGroup}, one that arrives after a newer group was already returned
     * is still delivered. When several groups are buffered, the lowest sequence is
     * returned first.
     *
     * Honors the range set by {@link setGroups}: a group
     * beyond the cap stays buffered (not dropped) and is offered once the cap rises, even
     * after a clean close, without blocking in-range groups that arrive behind it.
     * A group whose presentation time is further behind the live edge than this
     * subscriber's `maxAge` is skipped. The default of zero takes the live edge.
     * The budget remains attached after return, so a pending frame read rejects if a stalled
     * group becomes stale while newer data advances.
     *
     * The first call commits this track to arrival order: {@link ordered} throws afterwards.
     */
    recvGroup(): Promise<GroupConsumer | undefined>;
    /**
     * Take the next buffered group without blocking, honoring the same cursor bounds as
     * {@link recvGroup}.
     *
     * Returns `undefined` when nothing is deliverable right now, which is not by itself the
     * end of the track: a group may still arrive, or one may be parked beyond the
     * {@link setGroups} cap. Use it to drain what the retained window already holds, where
     * waiting for a sequence nothing will republish would park forever.
     */
    tryRecvGroup(): GroupConsumer | undefined;
    /**
     * Receive the next datagram in arrival order.
     *
     * Datagrams are a separate best-effort channel from groups (see
     * {@link Producer.appendDatagram}); they share only the sequence namespace. A consumer
     * that falls too far behind silently loses the oldest datagrams. Read this alongside
     * {@link recvGroup} (e.g. in a separate loop) to receive both channels concurrently.
     * The two cursors are independent: a datagram never moves the group cursor.
     */
    recvDatagram(): Promise<Datagram | undefined>;
    /**
     * Read this track's groups in sequence order instead of arrival order.
     *
     * Both cursors draw from the same buffer, so a track is read one way or the other: this
     * hands the subscription to the returned {@link Ordered} and leaves this handle inert.
     * {@link recvGroup} and {@link recvDatagram} throw afterwards. Throws once a
     * {@link recvGroup} call has already committed the track to arrival order.
     *
     * Datagrams come along: they are a separate cursor either way, so the choice of group
     * order says nothing about them, and reading them commits nothing.
     */
    ordered(): Ordered;
    /**
     * Update this subscription's options (e.g. priority), triggering a SUBSCRIBE_UPDATE to the
     * publisher. Mirrors the Rust `Subscriber::update`.
     */
    update(options: Subscription): void;
}
/**
 * A {@link Subscriber} that reads groups in sequence order.
 *
 * Created by {@link Subscriber.ordered}, which takes the subscription over: the two
 * cursors draw from one buffer, so a track is read one way or the other and never both.
 * Every group this returns has a higher sequence than the last, so a late arrival is
 * skipped rather than delivered out of turn.
 *
 * `maxAge` applies as this cursor reads, exactly as it does on the arrival cursor: a
 * group is skipped once its reach, where its immediate successor begins, is that far
 * behind the newest frame on the track. Nothing weaker convicts it, since the reach is
 * the only proof that every frame it could still hold is past the budget, so a backlog
 * inside the budget is still delivered whole, as a burst in order. The budget follows a
 * group already handed out too: a stalled group's pending frame read rejects once newer
 * content has pulled that far ahead.
 */
export declare class Ordered {
    #private;
    /** The track name. */
    readonly name: string;
    private constructor();
    /** Resolve this track's immutable publisher properties; see {@link Subscriber.info}. */
    info(): Promise<Info>;
    /** Settles once the track closes; see {@link Producer.closed}. */
    get closed(): GetPromise<Error | null>;
    /** This subscriber's current options, including defaults and the last {@link update}. */
    get subscription(): Getter<Subscription | undefined>;
    /** The latest group sequence observed on this track, if any. */
    latest(): number | undefined;
    /** The track's exclusive final boundary; see {@link Subscriber.final}. */
    final(): number | undefined;
    /** Resolve with the track's exclusive final boundary once known; see {@link Subscriber.finished}. */
    finished(): Promise<number>;
    /** Limit subsequent reads to these groups and return this reader for chaining. */
    withGroups(groups: Groups): this;
    /** Limit subsequent reads to these groups; see {@link Subscriber.setGroups}. */
    setGroups(groups: Groups): void;
    /** Update this subscription's options; see {@link Subscriber.update}. */
    update(options: Subscription): void;
    /** Close the track (optionally with an error), closing any pending groups. Idempotent. */
    close(abort?: Error): void;
    /**
     * Return the next group with a strictly-greater sequence number than the last returned.
     *
     * Late arrivals (sequence at or below the last returned) are silently skipped, as is a
     * group whose every frame is further behind the live edge than `maxAge` (the default of
     * zero keeps only what nothing newer has superseded). Honors the bounds set by
     * {@link setGroups}.
     */
    nextGroup(): Promise<GroupConsumer | undefined>;
    /**
     * Read the next frame across groups, in sequence order, with its group and frame numbers.
     *
     * Rides the same cursor as {@link nextGroup} and shares this handle's contract: a
     * buffered backlog is drained in full up to the point `maxAge` proves it useless.
     * Treat the returned frame bytes as read-only; they are shared with other consumers.
     */
    readFrame(): Promise<({
        group: number;
        frame: number;
    } & Frame) | undefined>;
    /** Read the next frame and decode it as a UTF-8 string. */
    readString(): Promise<string | undefined>;
    /** Read the next frame and parse it as JSON. */
    readJson(): Promise<unknown | undefined>;
    /** Read the next frame and decode it as a one-byte boolean, throwing on a malformed frame. */
    readBool(): Promise<boolean | undefined>;
    /**
     * Receive the next datagram in arrival order.
     *
     * Datagrams are a separate best-effort channel from groups (see
     * {@link Producer.appendDatagram}); they share only the sequence namespace, and
     * neither cursor moves the other. Unordered by construction, so this behaves
     * identically on either handle; it is here so a track carrying both channels needs
     * one subscription rather than two.
     */
    recvDatagram(): Promise<Datagram | undefined>;
}
//# sourceMappingURL=track.d.ts.map