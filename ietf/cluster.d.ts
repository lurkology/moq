/**
 * The MoQ Cluster extension (draft-lcurley-moq-cluster-01).
 *
 * moq-transport carries no routing information, so a peer cannot tell whether an
 * advertisement already passed through us. This extension adds it:
 *
 * - each endpoint declares its own Hop ID via the HOP_ID Setup Option, which is also what
 *   negotiates the extension;
 * - every advertisement carries the HOP_PATH it traversed and the accumulated ROUTE_COST
 *   of that path, as Key-Value-Pair message parameters on PUBLISH_NAMESPACE and NAMESPACE,
 *   and a PUBLISH_NAMESPACE is repriced with the same parameters on a REQUEST_UPDATE.
 *
 * These are the semantics moq-lite carries natively on every announcement (see
 * `lite/announce.ts`); this module is the moq-transport binding, negotiated on draft-17+
 * only, where SETUP is a Key-Value-Pair block.
 *
 * A broadcast we produce carries a single-entry HOP_PATH and a cost of 0, and a route we
 * forward carries its own hop chain and warm cost with our id appended. What we get out of
 * declaring is also the other direction. A relay that knows our Hop ID withholds the advertisements that already flowed
 * through us, so publishing a broadcast no longer announces it back to us, which is what
 * moq-lite has always done with its own hop chain.
 *
 * @module
 * @internal
 */
export {};
//# sourceMappingURL=cluster.d.ts.map