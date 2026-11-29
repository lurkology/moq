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
import { ProtocolViolation, reason } from "../error.js";
import { HopSchema, MAX_HOPS, UNKNOWN_HOP } from "../hop.js";
import * as Varint from "../varint.js";
import { Parameters, SetupOption } from "./parameters.js";
import { Version } from "./version.js";
/**
 * Whether a version can negotiate the extension.
 *
 * Draft-17 is the first with the unified SETUP: a bare Key-Value-Pair block that a new
 * option slots into without touching the message shape. Earlier drafts exchange SETUP over
 * the legacy control stream, which this extension does not cover.
 *
 * @internal
 */
export function supported(version) {
    return version !== Version.DRAFT_14 && version !== Version.DRAFT_15 && version !== Version.DRAFT_16;
}
/**
 * Read the peer's Hop ID out of its SETUP, or `undefined` when it did not negotiate.
 *
 * @internal
 */
export function fromSetup(params, version) {
    if (!supported(version))
        return undefined;
    // 0 is legal: the peer speaks the extension but withholds its identity.
    const value = params.getVarint(SetupOption.HopId);
    if (value === undefined)
        return undefined;
    return fromWire(value);
}
/**
 * Declare our own Hop ID, which is also what negotiates the extension.
 *
 * @internal
 */
export function intoSetup(params, self, version) {
    if (!supported(version))
        return;
    params.setVarint(SetupOption.HopId, self);
}
/**
 * Whether the session negotiated the extension, which is what decides whether an
 * advertisement carries the parameters in either direction.
 *
 * @internal
 */
export function negotiated(ids) {
    return ids?.peer !== undefined;
}
/**
 * The advertisement to send for one of our own broadcasts, or `undefined` on a session
 * that negotiated nothing.
 *
 * The sender's own Hop ID is always the last entry, so a receiver reconstructs the full
 * path without the sender restating it. We originate everything we advertise, so the path
 * is just us and the cost is 0: a subscription costs the peer nothing but the transfer,
 * since we are already producing the content.
 *
 * @internal
 */
export function advertise(ids) {
    if (ids === undefined || ids.peer === undefined)
        return undefined;
    return { hops: [ids.self], cost: 0n };
}
/**
 * Whether this advertisement looped back through `self`.
 *
 * A receiver discards such an advertisement: forwarding it would extend the loop, and
 * subscribing through it would route the receiver back to itself. Hop ID 0 identifies
 * nothing, so a receiver that withheld its own identity detects nothing.
 *
 * @internal
 */
export function loops(advert, self) {
    return self !== UNKNOWN_HOP && advert.hops.includes(self);
}
/**
 * Write an advertisement's parameters, ready to encode onto the wire.
 *
 * @internal
 */
export function intoParams(advert) {
    const params = new Parameters();
    params.hopPath = encodeHops(advert.hops);
    // Absent means 0, so a free path sends nothing.
    if (advert.cost !== 0n)
        params.routeCost = advert.cost;
    return params;
}
/**
 * Write a REQUEST_UPDATE's parameters: only what changed, and a cost of 0 explicitly,
 * since an omitted parameter keeps its value.
 *
 * @internal
 */
export function updateIntoParams(update) {
    const params = new Parameters();
    if (update.hops !== undefined)
        params.hopPath = encodeHops(update.hops);
    if (update.cost !== undefined)
        params.routeCost = update.cost;
    return params;
}
/** Write a HOP_PATH value: the entries fill it with no count of their own, framed by the
 * parameter's own length prefix. */
function encodeHops(hops) {
    validate(hops);
    const encoded = hops.map((hop) => Varint.encodeLeadingOnes(hop));
    const value = new Uint8Array(encoded.reduce((total, hop) => total + hop.length, 0));
    let offset = 0;
    for (const hop of encoded) {
        value.set(hop, offset);
        offset += hop.length;
    }
    return value;
}
/**
 * Read the parameters a negotiated session puts on every advertisement.
 *
 * The parameter block is mandatory there, so a message that ends before it (the base form)
 * or one whose block does not parse is the peer's violation, same as a block that parses but
 * carries no HOP_PATH.
 *
 * @internal
 */
export async function decodeParams(r, version) {
    let params;
    try {
        params = await Parameters.decode(r, version);
    }
    catch (err) {
        throw new ProtocolViolation(reason(err), { cause: err });
    }
    return fromParams(params);
}
/**
 * Read an advertisement out of a decoded parameter block.
 *
 * Every way this fails is one the draft says to close the session over: a negotiated session
 * that omits HOP_PATH, entries that do not exactly fill the parameter, an empty list, or a
 * non-zero Hop ID appearing twice. So they all surface as one {@link ProtocolViolation},
 * which the session dispatch acts on.
 *
 * @internal
 */
export function fromParams(params) {
    try {
        const value = params.hopPath;
        if (value === undefined)
            throw new Error("advertisement is missing HOP_PATH");
        return { hops: decodeHops(value), cost: params.routeCost ?? 0n };
    }
    catch (err) {
        throw new ProtocolViolation(reason(err), { cause: err });
    }
}
/**
 * Read a REQUEST_UPDATE's parameters: each is optional, and a malformed HOP_PATH is the
 * same violation it is on an advertisement.
 *
 * @internal
 */
export function updateFromParams(params) {
    try {
        const value = params.hopPath;
        return { hops: value === undefined ? undefined : decodeHops(value), cost: params.routeCost };
    }
    catch (err) {
        throw new ProtocolViolation(reason(err), { cause: err });
    }
}
/**
 * The advertisement after `update` lands on `held`: an omitted parameter keeps its value.
 *
 * @internal
 */
export function apply(held, update) {
    return { hops: update.hops ?? held.hops, cost: update.cost ?? held.cost };
}
/**
 * Read a Hop ID off the wire. The draft gives it the full 64-bit varint range, but a
 * {@link Hop} on this release line is 62 bits, so a wider id reads as {@link UNKNOWN_HOP}:
 * it identifies nothing, which costs loop detection through that hop instead of the session.
 */
function fromWire(value) {
    return value >= 1n << 62n ? UNKNOWN_HOP : HopSchema.parse(value);
}
/** Read a HOP_PATH value: bare varints filling the parameter, with no count of their own. */
function decodeHops(value) {
    const hops = [];
    let rest = value;
    while (rest.length > 0) {
        // A short read here means the entries did not exactly fill the length.
        const [hop, remain] = Varint.decodeLeadingOnes(rest);
        hops.push(fromWire(hop));
        rest = remain;
        // Bail before the buffer does: a hostile length would otherwise cost us one
        // allocation per entry all the way to 64KB of parameter value.
        if (hops.length > MAX_HOPS)
            throw new Error(`hop count exceeds maximum ${MAX_HOPS}`);
    }
    validate(hops);
    return hops;
}
/**
 * Reject a path that cannot have come from a conforming sender: an empty list, one longer
 * than we accept, or a non-zero Hop ID appearing twice (a loop). Duplicate zeros are legal,
 * since 0 identifies nothing.
 */
function validate(hops) {
    if (hops.length === 0)
        throw new Error("hop path is empty");
    if (hops.length > MAX_HOPS)
        throw new Error(`hop count ${hops.length} exceeds maximum ${MAX_HOPS}`);
    // MAX_HOPS is 32, so the quadratic scan is cheaper than allocating a set.
    for (let i = 0; i < hops.length; i++) {
        const hop = hops[i];
        if (hop === UNKNOWN_HOP)
            continue;
        if (hops.indexOf(hop, i + 1) !== -1)
            throw new Error(`hop ${hop} appears twice in the hop path`);
    }
}
//# sourceMappingURL=cluster.js.map