import type { Time } from "@moq/net";
import * as Moq from "@moq/net";
import { type Getter, type GetterInit } from "@moq/signals";
import type { Format } from "./format";
import type { BufferedRanges, Frame } from "./types";
/** Options for constructing a {@link Consumer}. */
export interface ConsumerProps {
    /** The container format used to decode each MoQ frame. */
    format: Format;
    /**
     * How stale a group may get before it is skipped, in milliseconds (default: 0).
     *
     * Measured as the span from the oldest buffered frame to the newest, so it bounds how long a
     * late or missing group is waited for. The local half of the subscription's
     * `maxAge`; both measure the same budget, one on the wire and one as frames are read.
     */
    maxAge?: GetterInit<Time.Milli>;
    /**
     * How long a head group that went quiet is waited for while a later one arrives, in milliseconds
     * (default and least: 500). What is read out plays a delay later, and a player can spend part of
     * that waiting for a group the link is late with.
     */
    patience?: GetterInit<Time.Milli>;
}
/** Reads frames from a MoQ track in order, buffering groups and skipping ones that age past `maxAge`. */
export declare class Consumer {
    #private;
    /** The time ranges currently buffered and ready to play. */
    readonly buffered: Getter<BufferedRanges>;
    /** Start consuming the given track, decoding frames with `props.format`. */
    constructor(track: Moq.Track.Subscriber, props: ConsumerProps);
    /**
     * Returns the next frame in order along with its group number and the current
     * {@link discontinuity} count, awaiting one if needed. A `frame` of undefined signals either
     * the end of that group or, when `end` is present, an exclusive media endpoint carried by a
     * legacy marker. The overall result is undefined once closed. When `discontinuity`
     * jumps relative to the previous call, re-apply startup delay and skip: it is a playhead
     * event, not a decoder flush.
     *
     * `continuous` is true when this result picks up exactly where the previous frame left off, so
     * the span between them can be treated as delivered. It is false on the first frame, after a
     * playhead event, and whenever the consumer threw content away to keep up: a slow group skipped
     * for the max age, a group truncated by a decode error. Use it rather than comparing group
     * numbers, which are not required to be sequential: adjacency neither proves the timeline is
     * unbroken nor catches a group dropped on the way past.
     *
     * It reports what this consumer dropped plus marker groups the publisher declared.
     * An unmarked forward timestamp jump still reads as continuous because nothing on the wire says
     * the missing span will never arrive.
     * After buffered groups drain, a finished track returns undefined and an aborted track throws.
     */
    next(): Promise<{
        frame: Frame | undefined;
        group: number;
        discontinuity: number;
        continuous: boolean;
        end?: Time.Micro;
    } | undefined>;
    /**
     * A counter that increments at each playhead event: a declared marker group, an unproven
     * delivered hole, or a latency skip. Also surfaced per-read via {@link next}.
     */
    get discontinuity(): number;
    /** Stop consuming and release the track and all buffered groups. */
    close(): void;
}
//# sourceMappingURL=consumer.d.ts.map