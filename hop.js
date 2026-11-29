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
export const HopSchema = z
    .bigint()
    .check(z.refine((value) => value >= 0n && value < 1n << 62n, "Hop must be a non-negative 62-bit integer"))
    .brand("Hop");
/**
 * The reserved id 0, meaning "no identity".
 *
 * It stands in for an endpoint that never declared one, and any number of endpoints can
 * be 0, so it identifies nothing: it is never a loop, never a publisher two chains have
 * in common, and never excluded from an advertisement. A chain that holds a 0 anywhere
 * is anonymous for route selection.
 */
export const UNKNOWN_HOP = HopSchema.parse(0n);
/**
 * Maximum length of a hop chain. Must match `MAX_HOPS` in Rust's `model/origin.rs`.
 *
 * Broadcasts with longer chains are rejected, which bounds loop detection and rejects
 * pathological announcements across clusters with unbounded forwarding.
 */
export const MAX_HOPS = 32;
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
export function randomHop() {
    const buf = new BigUint64Array(1);
    crypto.getRandomValues(buf);
    // Mask to 53 bits.
    const raw = buf[0] & 0x1fffffffffffffn;
    // Guard against the (astronomically unlikely) zero draw.
    return HopSchema.parse(raw === 0n ? 1n : raw);
}
/**
 * Name an unknown original publisher: put `stamp`, the receiving connection's own random id,
 * in front of a chain that starts with 0, and turn an empty chain into `[stamp, 0]`. A
 * publisher that reconnects then reads downstream as a new first hop, while the 0 after the
 * stamp keeps the route ranked as anonymous. `undefined` if the chain is full or already holds
 * `stamp`. Mirrors `Hops::stamp` in rs/moq-net.
 */
export function stampHops(hops, stamp) {
    if (hops.length === 0)
        return [stamp, UNKNOWN_HOP];
    if (hops[0] !== UNKNOWN_HOP)
        return [...hops];
    if (hops.length >= MAX_HOPS || hops.includes(stamp))
        return undefined;
    return [stamp, ...hops];
}
/** Constructors for {@link Cost}. */
export const Cost = {
    /** A free path in both magnitudes: what a live publisher seeds. */
    zero: { warm: 0n, cold: 0n },
};
/** Constructors and helpers for {@link Route}. */
export const Route = {
    /** An empty hop chain at zero cost: what a publisher seeds for a live broadcast. */
    default: { hops: [], cost: Cost.zero },
    /** Normalize a partial route, treating a bare bigint cost as both magnitudes alike. */
    normalize(route = {}) {
        const hops = route.hops ? [...route.hops] : [];
        const cost = route.cost;
        if (cost === undefined)
            return { hops, cost: Cost.zero };
        if (typeof cost === "bigint")
            return { hops, cost: { warm: cost, cold: cost } };
        return { hops, cost: { warm: cost.warm, cold: cost.cold } };
    },
};
/**
 * Whether this route passed through an anonymous hop (id 0) at any depth.
 *
 * An empty chain is a local announcement, not the anonymous mark. Ingress fills a
 * received empty list with {@link UNKNOWN_HOP} before yielding it.
 */
export function isAnonymous(route) {
    return route.hops.includes(UNKNOWN_HOP);
}
/** Whether two routes name the same hop chain and cost. */
export function routesEqual(a, b) {
    if (a === b)
        return true;
    if (!a || !b)
        return false;
    return (a.cost.warm === b.cost.warm &&
        a.cost.cold === b.cost.cold &&
        a.hops.length === b.hops.length &&
        a.hops.every((hop, i) => hop === b.hops[i]));
}
//# sourceMappingURL=hop.js.map