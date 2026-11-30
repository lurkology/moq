/**
 * MP4 decoding utilities for parsing fMP4 init and data segments.
 * Used by WebCodecs to extract raw frames from CMAF container.
 */
import type { Time } from "@moq/net";
/**
 * Result of parsing an init segment.
 */
export interface InitSegment {
    /** Codec-specific description (avcC, hvcC, esds, dOps, etc.) */
    description?: Uint8Array;
    /** Time units per second */
    timescale: number;
    /** Track ID from the init segment */
    trackId: number;
    /** Whether the track carries audio or video. */
    kind: "audio" | "video";
    /** Default sample duration from moov/mvex/trex, used when not overridden in tfhd/trun. */
    defaultSampleDuration: number;
    /** Default sample size from moov/mvex/trex, used when not overridden in tfhd/trun. */
    defaultSampleSize: number;
    /**
     * Default sample flags from moov/mvex/trex, used when not overridden in tfhd/trun.
     *
     * Some encoders (notably gstreamer/ffmpeg passthrough) only set sample flags
     * in trex, leaving tfhd defaults and per-sample trun flags zero. Without this
     * fallback every sample would appear as a sync sample.
     */
    defaultSampleFlags: number;
}
/**
 * A decoded sample from a data segment.
 */
export interface Sample {
    /** Raw sample data */
    data: Uint8Array;
    /** Timestamp in microseconds */
    timestamp: number;
    /** Whether this is a video keyframe (sync sample). Always false for audio; see {@link InitSegment.kind}. */
    keyframe: boolean;
    /** Sample duration in microseconds (0 when the fragment doesn't carry one) */
    duration: number;
}
/**
 * Parse an init segment (ftyp + moov) to extract codec description and timescale.
 *
 * @param init - The init segment data
 * @returns Parsed init segment information
 */
export declare function decodeInitSegment(init: Uint8Array): InitSegment;
/**
 * Extract just the base media decode time from a data segment (moof + mdat).
 * This is a lighter-weight function when you only need the timestamp.
 *
 * @param segment - The moof + mdat data
 * @param init - Parsed init segment (provides timescale)
 * @returns The base media decode time in microseconds
 */
export declare function decodeTimestamp(segment: Uint8Array, init: InitSegment): Time.Micro;
/**
 * Parse a data segment (moof + mdat) to extract raw samples.
 *
 * Sample duration/size/flags fall back through trun → tfhd → trex (init segment)
 * per ISO/IEC 14496-12 §8.8.7. The init segment's trex defaults are required for
 * fragments where the encoder only set them once in moov (e.g. gstreamer passthrough).
 *
 * @param segment - The moof + mdat data
 * @param init - Parsed init segment (provides timescale and trex defaults)
 * @returns Array of decoded samples
 */
export declare function decodeDataSegment(segment: Uint8Array, init: InitSegment): Sample[];
//# sourceMappingURL=decode.d.ts.map