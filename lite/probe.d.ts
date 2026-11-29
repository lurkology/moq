import type { Reader, Writer } from "../stream.ts";
import { Version } from "./version.ts";
/** The metrics a PROBE message carries. Each is independently optional. */
export interface ProbeInit {
    /** Estimated send bitrate in bits per second. Omit if unknown. */
    bitrate?: number;
    /** Smoothed round-trip time in milliseconds. Omit if unknown. */
    rtt?: number;
}
/**
 * A PROBE message: the publisher's current view of the connection.
 *
 * Both metrics are independently optional and travel as 0 for unknown, so a
 * transport exposing only one still has something to report. A measured 0 is
 * rounded up to 1, since the wire cannot tell it from unknown.
 */
export declare class Probe {
    #private;
    /** Estimated send bitrate in bits per second, or undefined if unknown. */
    bitrate?: number;
    /** Smoothed round-trip time in milliseconds, or undefined if unknown. */
    rtt?: number;
    constructor({ bitrate, rtt }?: ProbeInit);
    encode(w: Writer, version: Version): Promise<void>;
    static decode(r: Reader, version: Version): Promise<Probe>;
    static decodeMaybe(r: Reader, version: Version): Promise<Probe | undefined>;
}
//# sourceMappingURL=probe.d.ts.map