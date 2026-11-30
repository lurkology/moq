/* @ts-self-types="./timeline.d.ts" */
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
import * as z from "@zod/mini";
import { u53, u53Schema } from "./catalog";
const RecordSchema = z.looseObject({
    segment: u53Schema,
    pts: u53Schema,
    duration: u53Schema,
    tracks: z.optional(z.record(z.string(), z.array(z.object({ start: u53Schema, end: u53Schema, keyframe: z.optional(z.boolean()) })))),
});
/** The default timeline timescale: 1000 units per second (milliseconds). */
export const DEFAULT_TIMESCALE = 1000;
/**
 * The conventional {@link ProducerProps.durationMin} (1 second), in milliseconds, for callers
 * with no opinion of their own.
 */
export const DEFAULT_DURATION_MIN_MS = 1000;
/** Recent segment records repeated when the Window track rolls to a new group. */
const CHECKPOINT_RECORDS = 256;
/**
 * The conventional name for a broadcast's timeline track (the `.z` marks the
 * DEFLATE-compressed window, like the catalog's `.json.z` sibling). The actual name is read
 * from the catalog's root `archive` entry, so this is only a default.
 */
export const DEFAULT_NAME = "timeline.z";
/** Reads the timeline advertised by a catalog archive entry. */
export class Consumer {
    #track;
    #window;
    #timescale;
    /** Wrap a subscription to the archive's timeline track. */
    constructor(track, archive) {
        this.#track = track;
        if (!Number.isSafeInteger(archive.timescale) || archive.timescale <= 0) {
            throw new Error("invalid timeline timescale");
        }
        this.#timescale = archive.timescale;
        this.#window = new Json.Window.Consumer({ track, compression: true });
    }
    /** Subscribe to the timeline named by the catalog's archive entry. */
    static subscribe(broadcast, archive) {
        return new Consumer(broadcast.track(archive.track).subscribe(), archive);
    }
    /** Get the next timeline event, or `undefined` when the track ends. */
    async next() {
        const event = await this.#window.next();
        if (event === undefined)
            return undefined;
        if ("push" in event) {
            const { index } = event.push;
            const value = RecordSchema.parse(event.push.value);
            const pts = this.#micros(value.pts);
            const duration = this.#micros(value.duration);
            return { push: { index, entry: { ...value, pts, duration } } };
        }
        return event;
    }
    #micros(units) {
        const value = (BigInt(units) * 1000000n) / BigInt(this.#timescale);
        if (value > BigInt(Number.MAX_SAFE_INTEGER))
            throw new Error("timeline timestamp overflow");
        return Number(value);
    }
    /** Iterate timeline events until the track ends. */
    async *[Symbol.asyncIterator]() {
        for (;;) {
            const event = await this.next();
            if (event === undefined)
                return;
            yield event;
        }
    }
    /** Close the timeline subscription. */
    close() {
        this.#track.close();
    }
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
export class Producer {
    #window;
    #trackName;
    #durationMinUs;
    #durationMaxUs;
    // Where the open (unflushed) segment starts; undefined until the first report.
    #start;
    // Explicit cut() boundaries not yet reached, in order.
    #cuts = [];
    // A cut() arrived, so the application owns the boundaries from here on and the durationMin
    // pacing stops. Without this the pacing races ahead of a source whose segments are longer
    // than the minimum, closing one before its real boundary is declared.
    #manual = false;
    #nextSegment = 0;
    #tracks = new Map();
    // Live reservations: while any exists, no record flushes (more tracks are still enrolling).
    #reservers = 0;
    // A segment overran durationMax, so the timeline stopped publishing.
    #overrun;
    /** Wrap an already-created MoQ track (named {@link DEFAULT_NAME} by convention). */
    constructor(track, props = {}) {
        this.#trackName = track.name;
        this.#durationMinUs = (props.durationMin ?? DEFAULT_DURATION_MIN_MS) * 1000;
        this.#durationMaxUs = props.durationMax === undefined ? undefined : props.durationMax * 1000;
        this.#window = new Json.Window.Producer({
            track,
            compression: true,
            checkpointRecords: CHECKPOINT_RECORDS,
        });
    }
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
    track(name) {
        this.#tracks.set(name, { pending: [], frontier: undefined, closed: false, pacing: false });
        return new Recorder(this, name);
    }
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
    pacingTrack(name) {
        this.#tracks.set(name, { pending: [], frontier: undefined, closed: false, pacing: true });
        return new Recorder(this, name);
    }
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
    cut(pts) {
        if (this.#overrun)
            throw this.#overrun;
        // Even a cut this rejects says the caller owns the boundaries.
        this.#manual = true;
        const since = this.#cuts.at(-1) ?? this.#start;
        if (since === undefined || pts >= since + this.#durationMinUs) {
            this.#cuts.push(pts);
            this.#pump(false);
        }
    }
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
    reserve() {
        this.#reservers += 1;
        let released = false;
        return () => {
            if (released)
                return;
            released = true;
            this.#reservers -= 1;
            this.#pump(false);
        };
    }
    /** The catalog's root `archive` entry advertising this timeline. */
    section() {
        const durationMax = this.#durationMaxUs === undefined
            ? undefined
            : u53(Math.ceil((this.#durationMaxUs * DEFAULT_TIMESCALE) / 1_000_000));
        return {
            track: this.#trackName,
            timescale: u53(DEFAULT_TIMESCALE),
            durationMax,
        };
    }
    /**
     * Flush the final (still open) segment and finish the track.
     *
     * Throws if a segment exceeded {@link ProducerProps.durationMax}.
     */
    finish() {
        // Nothing more will enroll, so an outstanding reservation has nothing left to wait for.
        this.#reservers = 0;
        this.#pump(true);
        if (this.#overrun)
            throw this.#overrun;
        // Skip an empty tail: a boundary with no content after it describes nothing.
        const start = this.#start;
        this.#start = undefined;
        if (start !== undefined) {
            for (const track of this.#tracks.values()) {
                if (track.pending.length > 0) {
                    this.#flushSegment(start, undefined);
                    break;
                }
            }
        }
        this.#window.finish();
    }
    /** @internal A group open reported by a {@link Recorder}. */
    report(name, sequence, pts, keyframe) {
        const track = this.#tracks.get(name);
        if (!track)
            return;
        track.pending.push({ sequence, pts, keyframe });
        this.#advance(track, pts);
    }
    /**
     * @internal A track's content ends at `pts`, without a group opening there. This is what
     * gives the final segment an honest duration, since its end is not a boundary anybody cut.
     */
    reportEnd(name, pts) {
        const track = this.#tracks.get(name);
        if (track)
            this.#advance(track, pts);
    }
    /** @internal A track's recorder closed: stop gating completeness on it. */
    close(name) {
        const track = this.#tracks.get(name);
        if (track)
            track.closed = true;
        this.#pump(false);
    }
    // Raise a track's frontier, then publish whatever that completed.
    #advance(track, pts) {
        if (track.frontier === undefined || pts > track.frontier)
            track.frontier = pts;
        // The first thing a pacing track reports anchors the first segment, so content produced
        // before any boundary exists belongs to the oldest segment rather than to nowhere. A
        // non-pacing track must not anchor it: a catalog published while the encoder is still warming
        // up would otherwise stretch segment 0 across the whole startup gap.
        if (this.#start === undefined && track.pacing)
            this.#start = pts;
        this.#pump(false);
    }
    // Publish every segment the media has finalized. `finished` is the terminal pass: no track
    // will report again, so one that never reached a boundary stops voting instead of holding
    // the timeline open forever.
    #pump(finished) {
        if (this.#tracks.size === 0 || this.#reservers > 0 || this.#overrun)
            return;
        while (this.#closeSegment(finished)) {
            if (this.#overrun)
                break;
        }
    }
    // Publish the open segment if the media has finalized it, returning whether it did.
    #closeSegment(finished) {
        const start = this.#start;
        if (start === undefined)
            return false;
        // Discard boundaries the timeline has already reached. Only the first is ever consulted,
        // so leaving a spent one there would block every later cut behind it and silently drop
        // the caller back to durationMin pacing.
        while (this.#cuts.length > 0 && this.#cuts[0] <= start)
            this.#cuts.shift();
        const boundary = this.#boundary(start, finished);
        if (!boundary)
            return false;
        const [end, cut] = boundary;
        // Every open pacing track has to have reported at or past the boundary, proving its ranges
        // for this segment are final. The track that voted for `end` has by construction; a track
        // with shorter groups can still be behind it. A non-pacing track is excluded: it may publish
        // rarely or never again, so waiting on it would stall the timeline for good.
        if (!finished) {
            for (const track of this.#tracks.values()) {
                if (track.closed || !track.pacing)
                    continue;
                if (track.frontier === undefined || track.frontier < end)
                    return false;
            }
        }
        this.#flushSegment(start, end);
        if (cut)
            this.#cuts.shift();
        this.#start = end;
        return true;
    }
    // Where the segment starting at `start` ends: an explicit cut when one is registered,
    // otherwise the first group boundary shared by every track that gives the segment its
    // minimum duration. The boolean reports which.
    #boundary(start, finished) {
        const cut = this.#cuts[0];
        if (cut !== undefined && cut > start)
            return [cut, true];
        // The application declared a boundary at some point, so it owns them all: pacing here
        // would close a segment the caller is about to cut somewhere else.
        if (this.#manual)
            return undefined;
        const threshold = start + this.#durationMinUs;
        let end;
        for (const track of this.#tracks.values()) {
            if (!track.pacing)
                continue;
            const candidate = track.pending.find((group) => group.pts >= threshold)?.pts;
            if (candidate === undefined) {
                // This track has produced nothing past the minimum yet, so ending the segment
                // would strand it. A closed track never will, and neither does anything on the
                // terminal pass, so neither one blocks.
                if (finished || track.closed)
                    continue;
                return undefined;
            }
            // The latest vote wins: it is a group boundary on the coarsest track, and every finer
            // track assigns its groups by start, so no group is split. A closed track still votes:
            // it can't report more, but the groups it did report are boundaries like any other.
            if (end === undefined || candidate > end)
                end = candidate;
        }
        return end === undefined ? undefined : [end, false];
    }
    // Emit the record for the segment starting at `start`: drain every track's groups before
    // `end` (all of them for the final, unbounded segment) into ranges.
    #flushSegment(start, end) {
        const pts = Math.floor((start * DEFAULT_TIMESCALE) / 1_000_000);
        let endUnits;
        if (end !== undefined) {
            endUnits = Math.floor((end * DEFAULT_TIMESCALE) / 1_000_000);
        }
        else {
            // The final segment has no end boundary, so it runs to the newest thing any track
            // reported: its end of content when the track reported one, otherwise the last group
            // it opened, which undercounts that group's tail.
            let max = start;
            for (const track of this.#tracks.values()) {
                if (!track.pacing)
                    continue;
                if (track.frontier !== undefined && track.frontier > max)
                    max = track.frontier;
            }
            endUnits = Math.floor((max * DEFAULT_TIMESCALE) / 1_000_000);
        }
        const duration = Math.max(0, endUnits - pts);
        // The catalog promised a bound and this segment breaks it, so the record would contradict
        // what consumers were told. Fail the timeline rather than publish it: a declared maximum
        // the media can't honor is a bug in the publisher.
        if (this.#durationMaxUs !== undefined) {
            const maxUnits = Math.ceil((this.#durationMaxUs * DEFAULT_TIMESCALE) / 1_000_000);
            if (duration > maxUnits) {
                this.#overrun = new Error(`timeline segment ${this.#nextSegment} lasted ${duration}ms, over the declared maximum ${maxUnits}ms`);
                // End the track rather than drop it: the records published before the promise
                // broke are still true, and a consumer that has them should keep them.
                this.#window.finish();
                return;
            }
        }
        const record = { segment: this.#nextSegment, pts, duration };
        this.#nextSegment += 1;
        const tracks = {};
        let any = false;
        for (const [name, track] of this.#tracks) {
            const ranges = [];
            while (track.pending.length > 0) {
                const group = track.pending[0];
                // A pacing track is assigned by content time. A non-pacing track is assigned by
                // arrival, so every group pending when the segment closes belongs to it regardless
                // of the timestamp basis carried by that track.
                if (track.pacing && end !== undefined && group.pts >= end)
                    break;
                track.pending.shift();
                const last = ranges.at(-1);
                // Contiguous sequences extend the run; a skip starts a new range (a gap: groups
                // that never existed).
                if (last && last.end + 1 === group.sequence) {
                    last.end = group.sequence;
                }
                else {
                    const range = { start: group.sequence, end: group.sequence };
                    if (!group.keyframe)
                        range.keyframe = false;
                    ranges.push(range);
                }
            }
            if (ranges.length > 0) {
                tracks[name] = ranges;
                any = true;
            }
        }
        if (any)
            record.tracks = tracks;
        this.#window.push(record);
    }
}
/**
 * Reports one media track's group opens into the shared {@link Producer}. It is the track's
 * single reporting handle; {@link close} ends the track's enrollment (segments stop waiting
 * on it). Minted by {@link Producer.track} and held by a {@link Legacy.Producer} (its
 * `timeline` prop).
 */
export class Recorder {
    #timeline;
    #name;
    /** @internal Minted by {@link Producer.track}. */
    constructor(timeline, name) {
        this.#timeline = timeline;
        this.#name = name;
    }
    /**
     * Report that group `sequence` opened at presentation time `pts` (microseconds),
     * `keyframe` stating whether its first frame is one. Reports must be in group order with
     * monotonic timestamps.
     */
    record(sequence, pts, keyframe = true) {
        this.#timeline.report(this.#name, sequence, pts, keyframe);
    }
    /**
     * Report that this track's content extends to `pts` (microseconds), without a group opening
     * there.
     *
     * A group open says where content *starts*; the last group of a broadcast has no successor
     * to bound it, so its segment would otherwise be published a group short (zero for a segment
     * that is a single group). Report the end whenever you know it: closing a group, finishing a
     * track.
     */
    end(pts) {
        this.#timeline.reportEnd(this.#name, pts);
    }
    /** Close the track's enrollment: segments no longer wait on it. */
    close() {
        this.#timeline.close(this.#name);
    }
}
//# sourceMappingURL=timeline.js.map