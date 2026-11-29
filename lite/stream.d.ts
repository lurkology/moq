import type { AnnounceRequest } from "./announce.ts";
import type { Goaway } from "./goaway.ts";
import type { Group } from "./group.ts";
import type { SessionClient } from "./session.ts";
import type { Subscribe } from "./subscribe.ts";
import type { Track } from "./track.ts";
export type StreamBi = SessionClient | AnnounceRequest | Subscribe | Track | Goaway;
export type StreamUni = Group;
export declare const StreamId: {
    readonly Session: 0;
    readonly Announce: 1;
    readonly Subscribe: 2;
    readonly Fetch: 3;
    readonly Probe: 4;
    readonly Goaway: 5;
    readonly Track: 6;
    readonly ClientCompat: 32;
    readonly ServerCompat: 33;
};
/**
 * The varint type prefix on a unidirectional data stream.
 *
 * `Group` is the per-group frame stream. `Setup` (lite-05+) carries the single SETUP
 * message advertising this endpoint's capabilities.
 */
export declare const DataType: {
    readonly Group: 0;
    readonly Setup: 1;
};
/** A unidirectional data-stream type. See {@link DataType}. */
export type DataType = (typeof DataType)[keyof typeof DataType];
//# sourceMappingURL=stream.d.ts.map