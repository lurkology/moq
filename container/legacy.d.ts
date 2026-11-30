import * as Moq from "@moq/net";
import { Time } from "@moq/net";
export type { BufferedRange, BufferedRanges, Frame } from "./types";
import type { AudioConfig, VideoConfig } from "../catalog";
import type { Recorder as TimelineRecorder } from "../timeline";
import type { Format as ContainerFormat } from "./format";
import type { Frame } from "./types";
/** The legacy hang container: a microsecond timestamp varint followed by the raw codec payload. */
export declare class Format implements ContainerFormat {
    /** Configure the format for the track's media kind. */
    readonly kind: "audio" | "video" | "data";
    /** Configure the format from a catalog entry or an explicit media kind. */
    constructor(config: AudioConfig | VideoConfig | "audio" | "video" | "data");
    /** Write the final video frame's end timestamp before the group closes. */
    finishGroup(group: Moq.Group.Producer, end?: Time.Micro): void;
    /** Return the video-frame or audio-source endpoint for an empty codec payload. */
    end(frame: Frame): Time.Micro | undefined;
    /** Decode one legacy frame, including an empty-payload duration marker. */
    decode(frame: Uint8Array): Frame[];
}
/** A byte source that can be copied into a buffer, e.g. a WebCodecs EncodedChunk. */
export interface Source {
    /** Number of bytes the source will copy. */
    byteLength: number;
    /** Copy the source bytes into the given buffer. */
    copyTo(buffer: Uint8Array): void;
}
/** Encode a frame as a timestamp varint followed by the payload bytes. */
export declare function encodeFrame(source: Uint8Array | Source, timestamp: Time.Micro): Uint8Array;
/** Options for a legacy-container {@link Producer}. */
export interface ProducerProps {
    /**
     * Report each group open (sequence + start timestamp) into the broadcast's timeline, so
     * consumers can index the media without downloading it. Mint one via
     * {@link Timeline.Producer.track}.
     */
    timeline?: TimelineRecorder;
}
/** Writes legacy-container frames into a MoQ track, starting a new group on each keyframe. */
export declare class Producer {
    #private;
    /** Wrap a track to publish legacy-container frames into it. */
    constructor(track: Moq.Track.Producer, format: Format, props?: ProducerProps);
    /** Encode and append a frame; a keyframe starts a new group. Throws if the first frame is not a keyframe, or if the timestamp sits below the live edge earlier groups reached. */
    encode(data: Uint8Array | Source, timestamp: Time.Micro, keyframe: boolean): void;
    /**
     * Close the current group and mark a break in the timeline: whatever comes next does not
     * continue it. Call it when the timeline is about to jump, e.g. an encoder pausing for lack of
     * demand or switching source; the next keyframe already rolls the group over on its own.
     *
     * `end` is where the content stops, estimated from the frame cadence when omitted. After closing
     * the group, this publishes a marker group of one empty frame at `end`, or at the live edge
     * without one. Without the marker, a group's reach runs to its successor's first frame, so the
     * group before a pause reads as live until whatever resumes it, and a subscriber joining
     * mid-break is handed that stale media. The marker bounds it, and it is the latest group a
     * joiner lands on. Data tracks only close the group, since an empty payload is data. No marker
     * is written until a frame follows the last one. Throws if `end` precedes the last video frame.
     */
    cut(end?: Time.Micro): void;
    /** Close the track and current group, optionally with an error. */
    close(err?: Error): void;
}
//# sourceMappingURL=legacy.d.ts.map