/**
 * Group role handles: an ordered stream of frames within a track, delivered over one QUIC stream.
 *
 * @module
 */
import { type GetPromise } from "@moq/signals";
import { Timestamp } from "./time.ts";
/** Maximum bytes of frames in a group. A write that would exceed this aborts with {@link GroupTooLarge}. */
export declare const MAX_GROUP_CACHE_BYTES: number;
/** Maximum number of frames in a group. 8192 is the largest legal group; the 8193rd write is {@link GroupTooLarge}. */
export declare const MAX_GROUP_FRAMES = 8192;
/**
 * A frame buffered in a group: its presentation {@link Timestamp} and payload bytes.
 *
 * The timestamp carries its own scale, so a track can pick its units; the wire layer
 * converts it into the track's negotiated timescale.
 */
export interface Frame {
    /** The frame payload. */
    payload: Uint8Array;
    /**
     * Presentation timestamp. Required: for a payload with no presentation time of its own
     * (a JSON catalog, control state) pass {@link Timestamp.now} explicitly.
     */
    timestamp: Timestamp;
}
/** Options for a sequence-aware frame read. */
export interface ReadOptions {
    /**
     * The lowest sequence number the caller wants; defaults to the whole group.
     *
     * Frames below it are discarded instead of returned. The group still starts at frame 0,
     * so this is a reader filter, not a missing prefix.
     */
    from?: number;
}
/** Immutable group metadata. */
export interface Info {
    /** Sequence number of this group within its track. */
    sequence: number;
}
/**
 * The write side of an ordered stream of frames within a track.
 *
 * @public
 */
export declare class Producer {
    #private;
    /** Sequence number of this group within its track. */
    readonly sequence: number;
    constructor(sequence: number);
    /**
     * Settles once the group closes: `null` on a clean close, or the abort {@link Error}.
     * Peek it synchronously (`undefined` while open), observe it reactively, or `await` it.
     */
    get closed(): GetPromise<Error | null>;
    /** A read handle for this group. */
    consume(): Consumer;
    /** Writes a frame to the group. */
    writeFrame(frame: Frame): void;
    /** Write a string as a single UTF-8 encoded frame, stamped with {@link Timestamp.now}. */
    writeString(str: string): void;
    /** Write a value as a single JSON-encoded frame, stamped with {@link Timestamp.now}. */
    writeJson(json: unknown): void;
    /** Write a boolean as a single one-byte frame, stamped with {@link Timestamp.now}. */
    writeBool(bool: boolean): void;
    /** True once the group has been closed. */
    get isClosed(): boolean;
    /** Closes the group, optionally with an error to abort readers. */
    close(abort?: Error): void;
}
/**
 * The read side of an ordered stream of frames within a track.
 *
 * Created internally: obtain one from {@link Producer.consume} or a track subscriber's
 * group reads.
 *
 * @public
 */
export declare class Consumer {
    #private;
    /** Sequence number of this group within its track. */
    readonly sequence: number;
    private constructor();
    /**
     * Settles when this consumer reaches a terminal state: `null` after a clean close has no
     * unread or in-flight frames, or the terminal {@link Error}.
     * Peek it synchronously (`undefined` while open), observe it reactively, or `await` it.
     */
    get closed(): GetPromise<Error | null>;
    /** True once no further frames can be read: the group has closed and every buffered frame is read. */
    get done(): boolean;
    /** True once the group has been closed, regardless of whether buffered frames remain unread. Synchronous complement to the {@link closed} promise. */
    get isClosed(): boolean;
    /**
     * How many frames the group has held, including any already read.
     *
     * It is also the next frame's sequence number, so `frameCount - 1` names the newest
     * frame written so far. A publisher snapshots it to resolve the track's live edge.
     */
    get frameCount(): number;
    /**
     * Reads the next already-buffered frame without blocking.
     * Treat the returned frame bytes as read-only; they are shared with other consumers.
     *
     * Returns `undefined` when nothing is buffered right now. That is not by itself
     * end-of-group: check {@link done} to tell "no frame buffered yet" from "finished".
     */
    tryReadFrame(): Frame | undefined;
    /** Like {@link tryReadFrame} but also reports the frame's sequence number within the group. */
    tryReadFrameSequence(): ({
        sequence: number;
    } & Frame) | undefined;
    /** Resolves once {@link readFrame} would not block. */
    readable(): Promise<void>;
    /**
     * Reads the next frame from the group.
     * Treat the returned frame bytes as read-only; they are shared with other consumers.
     */
    readFrame(): Promise<Frame | undefined>;
    /**
     * Reads the next frame along with its sequence number within the group.
     * Treat the returned frame bytes as read-only; they are shared with other consumers.
     */
    readFrameSequence(options?: ReadOptions): Promise<({
        sequence: number;
    } & Frame) | undefined>;
    /** Reads the next frame and decodes its payload as a UTF-8 string. */
    readString(): Promise<string | undefined>;
    /** Reads the next frame and parses its payload as JSON. */
    readJson(): Promise<unknown | undefined>;
    /** Reads the next frame and decodes its payload as a one-byte boolean. */
    readBool(): Promise<boolean | undefined>;
    /** Closes the group, optionally with an error to abort readers. Idempotent. */
    close(abort?: Error): void;
}
//# sourceMappingURL=group.d.ts.map