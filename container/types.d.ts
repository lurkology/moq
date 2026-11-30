import { Time } from "@moq/net";
/** A decoded media frame: codec payload plus its presentation timestamp and keyframe flag. */
export interface Frame {
    /** The codec bitstream payload. */
    payload: Uint8Array;
    /** Presentation timestamp in microseconds. */
    timestamp: Time.Micro;
    /** Whether this frame opens a group, or is a video keyframe. Audio carries it only on a group start. */
    keyframe: boolean;
    duration?: Time.Micro;
}
/** A contiguous span of buffered media, in milliseconds. */
export interface BufferedRange {
    /** Start of the range in milliseconds. */
    start: Time.Milli;
    /** End of the range in milliseconds. */
    end: Time.Milli;
}
/** An ordered list of buffered time ranges. */
export type BufferedRanges = BufferedRange[];
/** Merge two sets of buffered ranges into a single sorted, non-overlapping list. */
export declare function mergeBufferedRanges(a: BufferedRanges, b: BufferedRanges): BufferedRanges;
//# sourceMappingURL=types.d.ts.map