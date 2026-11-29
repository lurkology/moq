/**
 * Endpoint identity within a hop chain, shared by both wire protocols.
 *
 * moq-lite carries these natively on every announcement; moq-transport carries them
 * via the MoQ Cluster extension (see `ietf/cluster.ts`). Mirrors `Hop` in
 * `rs/moq-net`.
 *
 * @module
 */
import * as z from "zod/mini";
/**
 * One relay's identity in a broadcast's hop chain, encoded as a 62-bit varint on the wire.
 *
 * Names a *hop*, not an {@link !Origin | Origin} routing table: this is the id a relay
 * stamps into a chain as an announcement passes through, so a receiver can spot its own
 * id and reject a loop. The SETUP parameter that carries it session-wide is `Hop` too.
 *
 * The {@link HopSchema} validates any incoming value and brands it so the type system
 * enforces "only validated ids flow into hop chains." Internal code that synthesizes one
 * (e.g. {@link randomHop}) uses `HopSchema.parse(...)` to brand a raw bigint.
 */
export declare const HopSchema: z.core.$ZodBranded<z.ZodMiniBigInt<bigint>, "Hop", "out">;
export type Hop = z.infer<typeof HopSchema>;
/**
 * The reserved id 0, meaning "no identity".
 *
 * It stands in for an endpoint that never declared one, and any number of endpoints can
 * be 0, so it identifies nothing: it is never a loop, never a publisher two chains have
 * in common, and never excluded from an advertisement. A chain that holds a 0 anywhere
 * is anonymous for route selection.
 */
export declare const UNKNOWN_HOP: Hop;
/**
 * Maximum length of a hop chain. Must match `MAX_HOPS` in Rust's `model/origin.rs`.
 *
 * Broadcasts with longer chains are rejected, which bounds loop detection and rejects
 * pathological announcements across clusters with unbounded forwarding.
 */
export declare const MAX_HOPS = 32;
/**
 * Generate a fresh hop with a random non-zero id.
 *
 * `crypto.getRandomValues` is overkill for best-effort loop detection, but
 * used for slightly better distribution than `Math.random` at negligible cost.
 *
 * TEMPORARY: the wire format allows 62 bits, but older `@moq/lite` JS clients
 * decode `AnnounceInterest.exclude_hop` as a u53 (number) and throw on anything
 * > 2^53-1. To keep those clients alive against fresh peers, we cap the random
 * id at 53 bits. Restore to 62 bits once the u62 fix has propagated to deployed
 * bundles. Mirrors `Hop::random` in rs/moq-net.
 */
export declare function randomHop(): Hop;
/**
 * Name an unknown original publisher: put `stamp`, the receiving connection's own random id,
 * in front of a chain that starts with 0, and turn an empty chain into `[stamp, 0]`. A
 * publisher that reconnects then reads downstream as a new first hop, while the 0 after the
 * stamp keeps the route ranked as anonymous. `undefined` if the chain is full or already holds
 * `stamp`. Mirrors `Hops::stamp` in rs/moq-net.
 */
export declare function stampHops(hops: readonly Hop[], stamp: Hop): Hop[] | undefined;
/**
 * What pulling content via a route costs, in two magnitudes accumulated together
 * and compared in that order: lower {@link Cost.warm} wins, and {@link Cost.cold}
 * breaks the tie.
 *
 * Both price the same path against different cache states. `warm` is what one more
 * subscription would cost the mesh right now, so it collapses to zero at any relay
 * already carrying the broadcast. `cold` prices the identical path as if nothing were
 * cached, so it keeps flowing through a warm relay unchanged and still says which of
 * two warm relays sits closer to the publisher.
 */
export interface Cost {
    /** The cost as the mesh stands today, discounted to zero at every carrying relay. */
    warm: bigint;
    /** The same path with every warm discount removed. */
    cold: bigint;
}
/** Constructors for {@link Cost}. */
export declare const Cost: {
    /** A free path in both magnitudes: what a live publisher seeds. */
    zero: Cost;
};
/**
 * The path a route took through the mesh and what using it costs.
 *
 * The metadata half of an advertisement: an origin `dynamic()` pairs it with the
 * pattern it covers, a broadcast `announce()` with the broadcast's exact path, and
 * an announce event carries it so consumers can read it back.
 */
export interface Route {
    /** The chain of hops the route has traversed, oldest first. */
    hops: Hop[];
    /** What pulling content via this route costs; lower wins. */
    cost: Cost;
}
/** Constructors and helpers for {@link Route}. */
export declare const Route: {
    /** An empty hop chain at zero cost: what a publisher seeds for a live broadcast. */
    default: Route;
    /** Normalize a partial route, treating a bare bigint cost as both magnitudes alike. */
    normalize(route?: Route | {
        hops?: readonly Hop[];
        cost?: Cost | bigint;
    }): Route;
};
/**
 * Whether this route passed through an anonymous hop (id 0) at any depth.
 *
 * An empty chain is a local announcement, not the anonymous mark. Ingress fills a
 * received empty list with {@link UNKNOWN_HOP} before yielding it.
 */
export declare function isAnonymous(route: Route): boolean;
/** Whether two routes name the same hop chain and cost. */
export declare function routesEqual(a: Route | undefined, b: Route | undefined): boolean;
//# sourceMappingURL=hop.d.ts.map