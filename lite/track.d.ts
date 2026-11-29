import * as Path from "../path.ts";
import type { Reader, Writer } from "../stream.ts";
import { Version } from "./version.ts";
/**
 * TRACK request: the first (and only) subscriber message on a Track Stream (0x6).
 * Asks for a track's immutable publisher properties without subscribing or fetching.
 */
export declare class Track {
    #private;
    broadcast: Path.Valid;
    track: string;
    constructor(broadcast: Path.Valid, track: string);
    encode(w: Writer, version: Version): Promise<void>;
    static decode(r: Reader, version: Version): Promise<Track>;
}
/**
 * TRACK_INFO reply: the publisher's sole message on a Track Stream, carrying the
 * track's immutable properties. Fetched once and reused across every SUBSCRIBE and
 * FETCH for the track.
 */
export declare class TrackInfo {
    #private;
    /** The publisher's tie-break priority for this track. */
    priority: number;
    /**
     * Publisher Max Age: an upper bound (milliseconds) on how long the publisher
     * caches a non-latest group past the arrival of a newer one.
     */
    maxAge: number;
    /**
     * Per-frame timestamp scale (units per second). Mandatory on Lite05: a real
     * (non-zero) scale, and every frame on the wire is prefixed with a zigzag-delta
     * timestamp at this scale.
     */
    timescale: number;
    constructor({ priority, maxAge, timescale, }: {
        priority?: number;
        maxAge?: number;
        timescale?: number;
    });
    encode(w: Writer, version: Version): Promise<void>;
    static decode(r: Reader, version: Version): Promise<TrackInfo>;
}
//# sourceMappingURL=track.d.ts.map