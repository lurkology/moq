import * as Path from "../path.ts";
import type { Reader, Writer } from "../stream.ts";
import { Version } from "./version.ts";
export declare class Fetch {
    #private;
    broadcast: Path.Valid;
    track: string;
    priority: number;
    group: number;
    /** Index of the first frame to return; 0 is the start of the group. Lite-06+. */
    startFrame: number;
    /**
     * Index of the last frame to return (inclusive), or undefined for through the end
     * of the group. Lite-06+.
     */
    endFrame?: number;
    constructor({ broadcast, track, priority, group, startFrame, endFrame, }: {
        broadcast: Path.Valid;
        track: string;
        priority: number;
        group: number;
        startFrame?: number;
        endFrame?: number;
    });
    encode(w: Writer, version: Version): Promise<void>;
    static decode(r: Reader, version: Version): Promise<Fetch>;
}
//# sourceMappingURL=fetch.d.ts.map