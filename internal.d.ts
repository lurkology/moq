/**
 * Package-internal constructor hooks. Classes keep their constructors private so consumers
 * can't mint detached handles; sibling modules create instances through these hooks instead.
 * Not exported from the package entrypoint.
 *
 * @module
 */
import type { Dispose, Getter } from "@moq/signals";
import type { Consumer as BroadcastConsumer, Producer as BroadcastProducer } from "./broadcast.ts";
import type { Frame, Consumer as GroupConsumer } from "./group.ts";
import type { Route } from "./hop.ts";
import * as Path from "./path.ts";
import type { Timestamp } from "./time.ts";
import type { Groups, Producer, Request, Subscriber } from "./track.ts";
import type { Advertised, Advertisements } from "./wire.ts";
/** Normalize public group bounds into an inclusive start and exclusive end. */
export declare function groupBounds(groups?: Groups): {
    start: number;
    end?: number;
};
/**
 * The announce-interest prefix a scope needs on a prefix-shaped wire: its literal head.
 * The peer echoes every suffix beneath it, and the caller filters what arrives.
 */
export declare function scopeHead(scope: Path.Pattern): Path.Valid;
/**
 * Whether a segment of `path` below `prefix` starts with `.`, which hides it from announce
 * discovery unless the request opts in. A path at or above the prefix never hides.
 */
export declare function hiddenBelow(prefix: Path.Valid, path: Path.Valid): boolean;
/**
 * Where each carried route lands under the requested prefix: its suffix beneath the
 * prefix, or the empty suffix for a route above it, where the most specific such route
 * wins the way a request through the prefix would resolve.
 */
export declare function presented(prefix: Path.Valid, table: Advertisements, carries: (covered: Path.Valid) => boolean): Map<Path.Valid, Advertised>;
/** Whether the announced prefix's subtree overlaps `scope`. */
export declare function scopeOverlaps(scope: Path.Pattern, prefix: Path.Valid): boolean;
/** What `scope` captures from an exact announced prefix, if it pins every wildcard. */
export declare function scopeCaptures(scope: Path.Pattern, prefix: Path.Valid): Path.Pattern[] | undefined;
/**
 * What a non-blocking group read found, which is everything the caller needs to decide what
 * to do next: no second look at the track's closed state, and no ordering rule to get wrong.
 */
export type Recv = 
/** A group to serve. It has already left the buffer, so dropping this is dropping the group. */
{
    kind: "group";
    group: GroupConsumer;
}
/** Nothing readable, but the track is live and may produce more. */
 | {
    kind: "idle";
}
/** The producer finished, yet groups above the cap are still held: raising it releases them. */
 | {
    kind: "boundary";
}
/** The producer finished and the buffer is drained. Nothing can follow. */
 | {
    kind: "done";
}
/** The track aborted. */
 | {
    kind: "error";
    error: Error;
};
/** A package-internal frame read the wire publisher completes once written. */
export interface ReadGroupFrame {
    /** Frame sequence within the group. */
    sequence: number;
    /** Frame returned to the publisher. */
    frame: Frame;
    /** Mark the frame delivered or deliberately skipped by the wire publisher. */
    complete(): void;
}
/** The next group or datagram sequence shared by dynamic producers of one broadcast track. */
export interface TrackSequence {
    next: number;
}
/** Per-track sequence namespaces owned by one broadcast generation. */
export type TrackSequences = Map<string, TrackSequence>;
/** Inputs for creating a package-internal track request. */
export interface TrackRequestOptions {
    /** The requested track name. */
    name: string;
    /** The producer that will serve the request. */
    producer: Producer;
    /** Sequence namespaces shared by the broadcast generation. */
    sequences: TrackSequences;
    /** Requests not yet accepted or rejected by the publisher. */
    pending: Set<Request>;
}
/** Hooks assigned in static blocks by the owning class. */
export declare const hooks: {
    /** Mint a track {@link Request}; assigned by `track.ts`. */
    makeRequest: (options: TrackRequestOptions) => Request;
    /** Access the existing producer while a request awaits immutable wire metadata. */
    pendingTrackProducer: (request: Request) => Producer;
    /**
     * Take the next group the subscriber's cursor allows, without waiting; assigned by `track.ts`.
     *
     * Synchronous so a caller can pop a group and act on it in the same turn. Park on
     * {@link groupChanged} when it reports `idle` or `boundary`.
     */
    tryRecvGroup: (subscriber: Subscriber) => Recv;
    /** Wake once a subscriber's group cursor may read differently; assigned by `track.ts`. */
    groupChanged: (subscriber: Subscriber, fn: () => void) => Dispose;
    /**
     * Exempt a subscriber from live-delivery policy for a one-shot FETCH scan: it names one
     * old group explicitly, so it is neither late against the live edge nor bound by the start
     * a live subscription resolves to.
     */
    exemptFetch: (subscriber: Subscriber) => void;
    /**
     * Replace a serving cursor. An omitted start keeps the current floor; a provided start
     * can lower it. Wire publishers apply SUBSCRIBE_UPDATE here rather than through
     * `setGroups`, which never rewinds.
     */
    replaceGroups: (subscriber: Subscriber, groups: Groups) => void;
    /** Return a group's first timestamp, retained even after its first frame is read. */
    groupTimestamp: (group: GroupConsumer) => Timestamp | undefined;
    groupLatest: (group: GroupConsumer) => Timestamp | undefined;
    /** Keep applying a subscription's drift policy after it hands a group out. */
    expireGroup: (group: GroupConsumer, expiry: {
        expired: () => boolean;
        changed: readonly Getter<unknown>[];
    }) => void;
    /** Start a group operation unless the handed-out group has expired, and stop it if the group expires mid-flight. */
    guardGroup: <T>(group: GroupConsumer, operation: () => Promise<T>) => Promise<T>;
    /** Read a frame the wire publisher completes (or skips) once written. */
    readGroupFrame: (group: GroupConsumer, from?: number) => Promise<ReadGroupFrame | undefined>;
    /** Make an evicted mirror terminal while its track timeline still contains it. */
    evictGroup: (group: GroupConsumer) => void;
    /** Attach the origin advertisement of a created broadcast. */
    attachAnnouncer: (producer: BroadcastProducer, announcer: {
        announce(route: Route): void;
        unannounce(): void;
    }) => void;
    /** Name a broadcast handle by the path an origin created or resolved it at. */
    stampPath: (target: BroadcastProducer | BroadcastConsumer, path: Path.Valid) => void;
};
//# sourceMappingURL=internal.d.ts.map