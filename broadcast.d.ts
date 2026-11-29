/**
 * Broadcast role handles: a named collection of tracks produced by a publisher.
 *
 * @module
 */
import { type GetPromise } from "@moq/signals";
import { Route } from "./hop.ts";
import * as Path from "./path.ts";
import * as track from "./track.ts";
/**
 * The write side of a broadcast.
 *
 * @public
 */
export declare class Producer {
    #private;
    constructor();
    /**
     * Settles once the broadcast closes: `null` on a clean close, or the abort {@link Error}.
     * Peek it synchronously (`undefined` while open), observe it reactively, or `await` it.
     */
    get closed(): GetPromise<Error | null>;
    /** A read handle for this broadcast, named by the path the origin created it at. */
    consume(): Consumer;
    /** Insert a track that is served directly, without an on-demand request round-trip. */
    insertTrack(track: track.Producer): void;
    /** Create a track, insert it into the broadcast, and return its producer. */
    createTrack(name: string, info?: Partial<track.Info>): track.Producer;
    /** Remove a statically inserted track by name. */
    removeTrack(name: string): void;
    /** A lazy read handle for a track on this broadcast. */
    track(name: string): track.Consumer;
    /**
     * Advertise this broadcast's exact path, or re-price a standing advertisement in place.
     *
     * Call it once the tracks a subscriber needs first (a catalog) exist. Until then the
     * broadcast exists for nobody, on its own origin or at a peer. Retracts on
     * {@link unannounce} or {@link close}. Throws if this producer was not created through an
     * origin, or if the broadcast is already closed.
     */
    announce(route?: Route | {
        hops?: Route["hops"];
        cost?: Route["cost"] | bigint;
    }): void;
    /**
     * Retract the advertisement of this broadcast's path, if any, from local consumers and
     * peers alike. {@link announce} brings it back.
     */
    unannounce(): void;
    /** End the broadcast for good: retract it, serve no new tracks, and refuse a later {@link announce}. Idempotent. */
    close(): void;
    /** @deprecated A broadcast end carries no cause; call `close()` without one. */
    close(abort?: Error): void;
}
/**
 * The read side of a broadcast.
 *
 * Created internally: obtain one from {@link Producer.consume} or an origin request.
 * The wire layers subclass it to resolve tracks over the network.
 *
 * @public
 */
export declare class Consumer {
    #private;
    protected constructor(shared?: never);
    /**
     * The path this handle names the broadcast by, which relative references in its catalog
     * (hang's `broadcast` field) resolve against.
     *
     * An origin stamps each handle it hands out with the path it was requested at, relative to
     * that origin handle's scope root, and a broadcast it created with the path it was created at.
     * Empty for a standalone broadcast, which is then its own root: any `..` reference escapes.
     */
    get path(): Path.Valid;
    /**
     * Settles once the broadcast closes: `null` on a clean close, or the abort {@link Error}.
     * Peek it synchronously (`undefined` while open), observe it reactively, or `await` it.
     *
     * Shared by every {@link clone}: it settles once the last handle closes. The subscribing
     * wire layer peeks it to evict a closed entry from its per-path consume cache.
     */
    get closed(): GetPromise<Error | null>;
    /**
     * Return another handle to the same broadcast, reference-counted with this one.
     *
     * Both handles read the same tracks, carry the same {@link path}, and share one {@link closed}
     * state; the broadcast closes only once *every* handle has {@link close}d. Used by the connection's per-path
     * consume cache to share one subscription across callers. Subclasses that resolve info over
     * the wire override this to preserve their type (see the wire layer's consumed broadcast).
     */
    clone(): Consumer;
    protected shareState(): never;
    /** Get a lazy handle for a track on this broadcast. Repeat subscriptions dedupe onto one upstream subscription. */
    track(name: string): track.Consumer;
    /**
     * Release this handle. The broadcast is closed once this was the last live handle;
     * while other {@link clone}s remain open it stays live.
     */
    close(): void;
    /** @deprecated A broadcast end carries no cause; call `close()` without one. */
    close(abort?: Error): void;
}
//# sourceMappingURL=broadcast.d.ts.map