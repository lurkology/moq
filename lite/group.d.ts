import type * as netGroup from "../group.ts";
import type { Cursor, Reader, Writer } from "../stream.ts";
import { type Version } from "./version.ts";
export declare class Group {
    #private;
    subscribe: bigint;
    sequence: number;
    /**
     * The index of the first frame on this stream within the group.
     *
     * 0 (the common case) means the stream carries the group from its beginning. A
     * higher value means the leading frames are not here, either because the
     * subscription started partway into the group or because the publisher only holds
     * the tail. Lite-06+; older versions always start at 0.
     */
    frameStart: number;
    constructor({ subscribe, sequence, frameStart, }: {
        subscribe: bigint;
        sequence: number;
        frameStart?: number;
    });
    encode(w: Writer, version: Version): Promise<void>;
    static decode(r: Reader, version: Version): Promise<Group>;
    static decodeMaybe(r: Reader, version: Version): Promise<Group | undefined>;
}
/**
 * A synchronous decode for one frame of a group or FETCH response stream.
 *
 * A non-zero `scale` means every frame is prefixed with a zigzag-delta timestamp (the lite-05
 * FRAME format), decoded into a Timestamp at that scale. Scale 0 (pre-lite-05) carries no
 * timestamp, so frames are wall-clock stamped on arrival.
 */
export declare function frameDecoder(scale: number): (c: Cursor) => netGroup.Frame;
/** Write a group stream's frames into `producer` until the stream ends or the producer closes. */
export declare function readFrames(stream: Reader, producer: netGroup.Producer, scale: number): Promise<void>;
//# sourceMappingURL=group.d.ts.map