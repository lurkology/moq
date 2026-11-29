import { type Cost, type Hop } from "../hop.ts";
import * as Path from "../path.ts";
import type { Reader, Writer } from "../stream.ts";
import { Version } from "./version.ts";
export type { Cost };
/**
 * Lite-07: copy `keep` path segments (from the head) or hops (from the tail) of the
 * live announcement `distance` back from the stream's next Announce ID, where 1 is the
 * latest ANNOUNCE_START. Resolved by {@link AnnounceHistory}.
 */
export type Base = {
    distance: bigint;
    keep: number;
};
/**
 * An announcement on the Announce Stream, advertising or retracting a broadcast.
 *
 * On lite-06+ these are three independently-typed messages (`ANNOUNCE_START`,
 * `ANNOUNCE_END`, `ANNOUNCE_RESTART`), each framed as `Type | Length | Body` like the
 * subscribe stream's responses. Each `active` (ANNOUNCE_START) implicitly assigns the
 * next announce id (a per-stream ordinal starting at 0); `endedId`/`restart` reference
 * that id instead of repeating the path. Older versions send a single ANNOUNCE_BROADCAST
 * message that retracts by path (`ended`).
 */
export type AnnounceBroadcast = 
/** A broadcast is now available, carrying the path suffix, the hop chain, and
 * (lite-06+) the route cost. An absent cost encodes as zero; it decodes as
 * `undefined` on a wire with no room for one. On lite-07, `suffix` follows the
 * segments `pathBase` copies and `hops` precede the ones `hopBase` copies. */
{
    status: "active";
    suffix: Path.Valid;
    hops: Hop[];
    cost?: Cost;
    pathBase?: Base;
    hopBase?: Base;
}
/** Pre-lite-06: a broadcast is no longer available, retracted by path. */
 | {
    status: "ended";
    suffix: Path.Valid;
}
/** Lite06+: a broadcast is no longer available, retracted by announce id.
 * The id is retired; referencing it again is a protocol violation. */
 | {
    status: "endedId";
    id: bigint;
}
/** Lite06+: atomically replace the announcement with this id (e.g. a new hop
 * chain after a relay failover, or a route whose cost moved). The id stays live. */
 | {
    status: "restart";
    id: bigint;
    hops: Hop[];
    cost?: Cost;
    hopBase?: Base;
}
/** An unknown lite-06+ announce type, skipped by length. Does not assign an id. */
 | {
    status: "skipped";
};
/** Encode one announcement, including its type discriminator (lite-06+) and length prefix. */
export declare function encodeAnnounceBroadcast(w: Writer, msg: AnnounceBroadcast, version: Version): Promise<void>;
/** Decode one announcement, including its type discriminator (lite-06+) and length prefix. */
export declare function decodeAnnounceBroadcast(r: Reader, version: Version): Promise<AnnounceBroadcast>;
/** Like {@link decodeAnnounceBroadcast} but resolves `undefined` on a clean FIN. */
export declare function decodeAnnounceBroadcastMaybe(r: Reader, version: Version): Promise<AnnounceBroadcast | undefined>;
type Advertised = {
    suffix: Path.Valid;
    hops: Hop[];
};
/**
 * The live announcements on one lite-06+ announce stream, by Announce ID: what
 * ANNOUNCE_END and ANNOUNCE_UPDATE reference, and what a lite-07 base copies from.
 * Every violation throws {@link ProtocolViolation}.
 */
export declare class AnnounceHistory {
    #private;
    /** An ANNOUNCE_START: resolve it and assign it the next id. */
    start(msg: {
        suffix: Path.Valid;
        hops: Hop[];
        pathBase?: Base;
        hopBase?: Base;
    }): Advertised;
    /** An ANNOUNCE_UPDATE: resolve its chain before replacing the old one, which it may be based on. */
    update(msg: {
        id: bigint;
        hops: Hop[];
        hopBase?: Base;
    }): Advertised;
    /** An ANNOUNCE_END: retire the id, returning its suffix. */
    end(id: bigint): Path.Valid;
}
/**
 * ANNOUNCE_REQUEST: sent by the subscriber to request ANNOUNCE_BROADCAST messages
 * for a path prefix. Renamed from `AnnounceInterest` in lite-05.
 */
export declare class AnnounceRequest {
    #private;
    prefix: Path.Valid;
    /** Lite04/05 only: the 62-bit Hop id of the peer asking for announces, which the
     * publisher uses to skip announces that already passed through it. Zero means "no
     * exclusion". Not on the wire elsewhere, so a value set here is ignored when encoding
     * for another version and decodes as zero.
     *
     * Must be a bigint: peer origins are up to 62 bits and overflow u53. */
    excludeHop: bigint;
    /** Lite07+: also announce routes with a `.`-prefixed segment below the prefix. Not on
     * the wire earlier, so a value set here is ignored when encoding for an older version
     * and decodes as false. */
    hidden: boolean;
    constructor(prefix: Path.Valid, excludeHop?: bigint, hidden?: boolean);
    encode(w: Writer, version: Version): Promise<void>;
    static decode(r: Reader, version: Version): Promise<AnnounceRequest>;
}
export declare class AnnounceInit {
    #private;
    suffixes: Path.Valid[];
    constructor(paths: Path.Valid[]);
    encode(w: Writer, version: Version): Promise<void>;
    static decode(r: Reader, version: Version): Promise<AnnounceInit>;
}
export declare class AnnounceOk {
    #private;
    hop: Hop;
    active: number;
    constructor(hop: Hop, active: number);
    encode(w: Writer, version: Version): Promise<void>;
    static decode(r: Reader, version: Version): Promise<AnnounceOk>;
}
//# sourceMappingURL=announce.d.ts.map