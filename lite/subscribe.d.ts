import * as Path from "../path.ts";
import type { Reader, Writer } from "../stream.ts";
import { Version } from "./version.ts";
/**
 * Exclusive model/local cap from a decoded inclusive last group.
 *
 * The wire's `Group End` is inclusive once decoded; the track model and `setGroups` are
 * exclusive. `undefined` stays unbounded.
 */
export declare function exclusiveGroupEnd(inclusive?: number): number | undefined;
/** The error for a requested range the wire cannot carry; see {@link emptyRange}. */
export declare const EMPTY_RANGE = "empty subscription range cannot be encoded";
/**
 * Inclusive last group a Subscribe message carries, from an exclusive model end.
 *
 * Empty (`0`) cannot be encoded: the wire's 0 means unbounded. Callers refuse an empty
 * requested range with {@link emptyRange} before reaching here.
 */
export declare function inclusiveGroupEnd(exclusive?: number): number | undefined;
/**
 * Whether a requested range asks for nothing.
 *
 * The wire has no encoding for one: its bounds are inclusive, so flooring the end would
 * either hand back the group the caller excluded (0 means unbounded) or invert the
 * range once the two bounds meet. An absent start is the live edge, so it only empties
 * the range when the end is 0.
 */
export declare function emptyRange({ startGroup, endGroup }: {
    startGroup?: number;
    endGroup?: number;
}): boolean;
export declare class SubscribeUpdate {
    #private;
    priority: number;
    /** Subscriber max latency in milliseconds; zero skips once a newer group is available. */
    maxAge: number;
    startGroup?: number;
    endGroup?: number;
    /** See {@link Subscribe.startFrame}. */
    startFrame: number;
    /** See {@link Subscribe.endFrame}. */
    endFrame?: number;
    constructor(props: {
        priority: number;
        maxAge?: number;
        startGroup?: number;
        endGroup?: number;
        startFrame?: number;
        endFrame?: number;
    });
    encode(w: Writer, version: Version): Promise<void>;
    static decode(r: Reader, version: Version): Promise<SubscribeUpdate>;
    static decodeMaybe(r: Reader, version: Version): Promise<SubscribeUpdate | undefined>;
}
export declare class Subscribe {
    #private;
    id: bigint;
    broadcast: Path.Valid;
    track: string;
    priority: number;
    /** Subscriber max latency in milliseconds; zero skips once a newer group is available. */
    maxAge: number;
    startGroup?: number;
    endGroup?: number;
    /**
     * First frame to deliver within `startGroup`'s group; 0 is the whole group.
     * Lite-06+. It qualifies the named group, so it needs `startGroup` to name one
     * (defined, including 0: group 0 can host a mid-group resume).
     */
    startFrame: number;
    /**
     * Last frame to deliver (inclusive) within `endGroup`'s group, or undefined for the
     * whole group. Lite-06+, and meaningless without an explicit `endGroup`.
     */
    endFrame?: number;
    constructor(props: {
        id: bigint;
        broadcast: Path.Valid;
        track: string;
        priority: number;
        maxAge?: number;
        startGroup?: number;
        endGroup?: number;
        startFrame?: number;
        endFrame?: number;
    });
    encode(w: Writer, version: Version): Promise<void>;
    static decode(r: Reader, version: Version): Promise<Subscribe>;
}
/**
 * Publisher's acknowledgement on the Subscribe Stream for drafts 01-04.
 *
 * Draft-05+ replaced this with implicit acceptance plus {@link SubscribeStart} /
 * {@link SubscribeEnd}; the immutable codec/timescale/cache moved to TRACK_INFO.
 */
export declare class SubscribeOk {
    #private;
    priority: number;
    /** Accepted subscriber max latency in milliseconds. */
    maxAge: number;
    startGroup?: number;
    endGroup?: number;
    constructor({ priority, maxAge, startGroup, endGroup, }: {
        priority?: number;
        maxAge?: number;
        startGroup?: number;
        endGroup?: number;
    });
    encode(w: Writer, version: Version): Promise<void>;
    static decode(r: Reader, version: Version): Promise<SubscribeOk>;
}
/**
 * Resolves the absolute start group of a Draft-05+ subscription. The first message
 * the publisher sends, once the start group is known. A value greater than the
 * requested start implicitly drops the leading range.
 *
 * There is no start frame: a partial group is only served to a subscriber that asked
 * for one, so delivery begins either at the requested `startFrame` (when this is the
 * requested group) or at frame 0 (when the publisher resolved to a later one).
 */
export declare class SubscribeStart {
    group: number;
    constructor(group: number);
    encode(w: Writer): Promise<void>;
    static decode(r: Reader): Promise<SubscribeStart>;
}
/**
 * Signals that no group at or after `group` (exclusive upper bound) will be produced
 * on a Draft-05+ subscription. `0` means the track ended before producing any groups.
 */
export declare class SubscribeEnd {
    /** The exclusive final group sequence: the first sequence that will never be produced. */
    group: number;
    /**
     * The number of group streams the publisher opened for this subscription.
     * Draft-07+ only; not on the wire before, where it decodes as 0.
     */
    streams: number;
    constructor(group: number, streams?: number);
    encode(w: Writer, version: Version): Promise<void>;
    static decode(r: Reader, version: Version): Promise<SubscribeEnd>;
}
export declare class SubscribeDrop {
    #private;
    start: number;
    end: number;
    error: number;
    constructor(props: {
        start: number;
        end: number;
        error: number;
    });
    encode(w: Writer): Promise<void>;
    static decode(r: Reader): Promise<SubscribeDrop>;
}
/**
 * A response message on the subscribe stream, prefixed with a type discriminator
 * on Draft-03+.
 *
 * The discriminator is version-dependent:
 * - Draft-03/04: `0x0` SUBSCRIBE_OK, `0x1` SUBSCRIBE_DROP.
 * - Draft-05/06: `0x0` SUBSCRIBE_START, `0x1` SUBSCRIBE_END, `0x2` SUBSCRIBE_DROP
 *   (SUBSCRIBE_OK was removed; acceptance is implicit).
 * - Draft-07+: `0x0` SUBSCRIBE_START, `0x1` SUBSCRIBE_END (SUBSCRIBE_DROP was removed).
 */
export type SubscribeResponse = {
    ok: SubscribeOk;
} | {
    start: SubscribeStart;
} | {
    end: SubscribeEnd;
} | {
    drop: SubscribeDrop;
};
export declare function encodeSubscribeResponse(w: Writer, resp: SubscribeResponse, version: Version): Promise<void>;
export declare function decodeSubscribeResponse(r: Reader, version: Version): Promise<SubscribeResponse>;
/** Like {@link decodeSubscribeResponse} but resolves `undefined` on a clean FIN. */
export declare function decodeSubscribeResponseMaybe(r: Reader, version: Version): Promise<SubscribeResponse | undefined>;
//# sourceMappingURL=subscribe.d.ts.map