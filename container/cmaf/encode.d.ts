/**
 * MP4 encoding utilities for creating fMP4 init segments (ftyp+moov) and data
 * segments (moof+mdat).
 */
import type * as Catalog from "../../catalog";
/**
 * Creates an initialization segment (ftyp + moov) for H.264 video.
 *
 * @example
 * ```ts
 * // From WebCodecs EncodedVideoChunkMetadata
 * const config = await encoder.encode(frame);
 * const metadata = config.decoderConfig;
 *
 * const initSegment = createVideoInitSegment({
 *   width: metadata.codedWidth,
 *   height: metadata.codedHeight,
 *   avcC: new Uint8Array(metadata.description),
 * });
 * ```
 */
export declare function createVideoInitSegment(config: Catalog.VideoConfig): Uint8Array;
/**
 * Creates an initialization segment (ftyp + moov) for audio.
 * Supports AAC (mp4a) and Opus codecs.
 */
export declare function createAudioInitSegment(config: Catalog.AudioConfig): Uint8Array;
/** A sample and its track metadata for a CMAF fragment. */
export interface DataSegmentOptions {
    /** Whether the track carries audio or video. */
    kind: "audio" | "video";
    /** Raw frame data */
    data: Uint8Array;
    /** Timestamp in timescale units */
    timestamp: number;
    /** Duration in timescale units */
    duration: number;
    /** Whether this opens a group or is a video keyframe; audio is always encoded as sync. */
    keyframe: boolean;
    /** Sequence number for this fragment */
    sequence: number;
    /** Track ID (default: 1) */
    trackId?: number;
}
/**
 * Encode a raw frame into a moof+mdat data segment.
 *
 * @param opts - Options for the data segment
 * @returns The encoded moof+mdat segment
 */
export declare function encodeDataSegment(opts: DataSegmentOptions): Uint8Array;
//# sourceMappingURL=encode.d.ts.map