/**
 * Publishing the broadcast's timeline: a single track carrying one record per aligned
 * segment, mapping a span of content time to the group ranges that carry it on each media
 * track. A consumer can seek (or build an HLS/DASH playlist) without downloading the media.
 * See the catalog's root {@link Catalog.Archive} entry that advertises it.
 *
 * Facts flow up and policy flows down, meeting in the shared {@link Producer}: each continuous
 * media track enrolls with {@link Producer.pacingTrack} and reports every group open through its
 * {@link Recorder}. A segment ends at the first group boundary that gives it at least
 * {@link ProducerProps.durationMin} on every pacing track, unless the application declares its
 * own with {@link Producer.cut}. A segment's record is published only once every pacing track
 * has reported past its end (or closed), so records are self-contained and immediately servable.
 *
 * @module
 */
import * as Json from "@moq/json";
import type * as Moq from "@moq/net";
import type { Time } from "@moq/net";
import type * as Catalog from "./catalog";
/**
 * A contiguous run of groups a track contributes to a segment, `start` through `end`
 * inclusive. More than one range in a segment means the group sequence is discontinuous (a
 * gap: groups that never existed).
 */
export interface Range {
    start: number;
    end: number;
    /**
     * Whether the run's first group starts with a keyframe, i.e. whether a player can join or
     * switch renditions at this range. Omitted when true (the default).
     */
    keyframe?: boolean;
}
/**
 * One timeline record: a complete aligned segment. `pts` and `duration` bound its span of
 * content time (in the timeline's timescale), and `tracks` maps each participating media
 * track to the group ranges that carry it. A track absent from `tracks` has no content for
 * the span (a gap).
 */
export interface Record {
    segment: number;
    pts: number;
    duration: number;
    tracks?: {
        [track: string]: Range[];
    };
}
/** The default timeline timescale: 1000 units per second (milliseconds). */
export declare const DEFAULT_TIMESCALE = 1000;
/**
 * The conventional {@link ProducerProps.durationMin} (1 second), in milliseconds, for callers
 * with no opinion of their own.
 */
export declare const DEFAULT_DURATION_MIN_MS: Time.Milli;
/**
 * The conventional name for a broadcast's timeline track (the `.z` marks the
 * DEFLATE-compressed window, like the catalog's `.json.z` sibling). The actual name is read
 * from the catalog's root `archive` entry, so this is only a default.
 */
export declare const DEFAULT_NAME = "timeline.z";
/** A complete segment with timestamps converted to microseconds. */
export type Entry = Omit<Record, "pts" | "duration"> & {
    pts: Time.Micro;
    duration: Time.Micro;
};
/** One change to the visible timeline window. */
export type Event = {
    push: {
        index: number;
        entry: Entry;
    };
} | {
    pop: Json.Window.Span;
} | {
    skip: Json.Window.Span;
};
/** Reads the timeline advertised by a catalog archive entry. */
export declare class Consumer implements AsyncIterable<Event> {
    #private;
    /** Wrap a subscription to the archive's timeline track. */
    private constructor();
    /** Subscribe to the timeline named by the catalog's archive entry. */
    static subscribe(broadcast: Moq.Broadcast.Consumer, archive: Catalog.Archive): Consumer;
    /** Get the next timeline event, or `undefined` when the track ends. */
    next(): Promise<Event | undefined>;
    /** Iterate timeline events until the track ends. */
    [Symbol.asyncIterator](): AsyncIterator<Event>;
    /** Close the timeline subscription. */
    close(): void;
}
/** How a {@link Producer} paces its segments. */
export interface ProducerProps {
    /**
     * The shortest a segment may be, in milliseconds of media time.
     *
     * A segment ends at the first point that is a group boundary on every enrolled track and at
     * least this far past the segment's start, so the track with the coarsest groups paces the
     * broadcast: a 2s GOP against a 1s minimum yields 2s segments, and a real-time encoder with
     * a 10 minute GOP yields one 10 minute segment, because there is nowhere else a segment
     * could start and stay decodable. A floor rather than a target on purpose: a floor is
     * always satisfiable (wait longer), while a ceiling is not. Defaults to
     * {@link DEFAULT_DURATION_MIN_MS}.
     */
    durationMin?: Time.Milli;
    /**
     * The longest a segment may be, in milliseconds of media time, advertised in the catalog
     * when set.
     *
     * Set it only when the publisher can actually promise one, i.e. it controls the encoder's
     * keyframe cadence. Consumers that need a bound up front use it (an HLS exporter's
     * EXT-X-TARGETDURATION), so it is a contract rather than a hint: a segment that would exceed
     * it fails the timeline instead of publishing a record that contradicts the catalog. Leave
     * it unset when the media decides, which is the common case for real-time and for anything
     * importing a source the publisher doesn't control.
     */
    durationMax?: Time.Milli;
}
/**
 * Publishes the broadcast's timeline track: one JSON record per complete segment,
 * DEFLATE-compressed (a `@moq/json` Window), plus the shared boundary list every media track's
 * groups map onto.
 *
 * One per broadcast. Tracks enroll with {@link track}; continuous media explicitly opts into
 * segmentation through {@link pacingTrack}. Both report group opens through the returned
 * {@link Recorder}. An application with its own boundaries overrides pacing with {@link cut}.
 * Advertise it in the catalog's root `archive` entry via {@link section}.
 */
export declare class Producer {
    #private;
    /** Wrap an already-created MoQ track (named {@link DEFAULT_NAME} by convention). */
    constructor(track: Moq.Track.Producer, props?: ProducerProps);
    /**
     * Enroll `name` without letting it influence segmentation, returning its {@link Recorder}.
     *
     * Its groups are recorded into whichever segment is open when they arrive, but the track never
     * votes on where a boundary falls and never holds a record back. This safe default is for a
     * catalog that emits only when renditions change, or an application's metadata track.
     *
     * Placement is by arrival rather than by content time: nothing waits for the track, so a group
     * that arrives after its segment flushed is recorded in the next one. Frames still carry their
     * own timestamps. One recorder per track: enrolling the same name again resets its state.
     */
    track(name: string): Recorder;
    /**
     * Enroll the media track `name` as a pacing track, returning its {@link Recorder}.
     *
     * The track votes on boundaries and gates completeness until its recorder closes. Enroll it
     * when it is about to produce: an enrolled but silent pacing track holds every record back,
     * since a segment is not complete until every pacing track's content is known.
     *
     * This opt-in is for continuously publishing media. A sparse track belongs in {@link track},
     * otherwise it can stall the timeline when it goes quiet.
     */
    pacingTrack(name: string): Recorder;
    /**
     * Declare a segment boundary at `pts` (microseconds), overriding the
     * {@link ProducerProps.durationMin} pacing.
     *
     * For applications that know their own boundaries (an imported playlist, on-disk CMAF
     * segments, an encoder placing keyframes). Cutting ahead of the media is fine: the record
     * still waits for every track's groups. A cut that would make a segment shorter than the
     * minimum is ignored, so several producers declaring the same boundaries cost nothing.
     *
     * The first call takes over for good: {@link ProducerProps.durationMin} pacing stops, since it
     * would otherwise close a segment just before the caller declares where it really ends.
     *
     * Throws if a segment already exceeded {@link ProducerProps.durationMax}.
     */
    cut(pts: Time.Micro): void;
    /**
     * Begin reserving the track set, returning a function that releases the reservation.
     *
     * The counterpart to the Rust catalog's `reserve`, for the same reason: while any
     * reservation is outstanding the track set may still grow, so records are withheld from the
     * broadcast. A record is immutable once published and its completeness is judged against the
     * tracks enrolled *at that moment*, so a segment that flushes while a sibling rendition is
     * still enrolling omits it for good, and that rendition's earlier groups then land in
     * whatever segment flushes next.
     *
     * Take one around whatever brings the tracks up, so a producer that enrolls its renditions
     * one at a time publishes nothing until they are all in. Reservations nest, and releasing
     * the same one twice is a no-op; the last one released flushes.
     */
    reserve(): () => void;
    /** The catalog's root `archive` entry advertising this timeline. */
    section(): Catalog.Archive;
    /**
     * Flush the final (still open) segment and finish the track.
     *
     * Throws if a segment exceeded {@link ProducerProps.durationMax}.
     */
    finish(): void;
}
/**
 * Reports one media track's group opens into the shared {@link Producer}. It is the track's
 * single reporting handle; {@link close} ends the track's enrollment (segments stop waiting
 * on it). Minted by {@link Producer.track} and held by a {@link Legacy.Producer} (its
 * `timeline` prop).
 */
export declare class Recorder {
    #private;
    /**
     * Report that group `sequence` opened at presentation time `pts` (microseconds),
     * `keyframe` stating whether its first frame is one. Reports must be in group order with
     * monotonic timestamps.
     */
    record(sequence: number, pts: Time.Micro, keyframe?: boolean): void;
    /**
     * Report that this track's content extends to `pts` (microseconds), without a group opening
     * there.
     *
     * A group open says where content *starts*; the last group of a broadcast has no successor
     * to bound it, so its segment would otherwise be published a group short (zero for a segment
     * that is a single group). Report the end whenever you know it: closing a group, finishing a
     * track.
     */
    end(pts: Time.Micro): void;
    /** Close the track's enrollment: segments no longer wait on it. */
    close(): void;
}
//# sourceMappingURL=timeline.d.ts.map