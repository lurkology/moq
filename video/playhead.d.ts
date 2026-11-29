import type * as Catalog from "@moq/hang/catalog";
import { Time } from "@moq/net";
/**
 * How far behind live a rendition's playhead can sit while still being at its own live edge.
 *
 * Its catalog `delay` behind the broadcast's earliest rendition, plus its own spread: frames arrive
 * one group at a time, so the sync buffer has to cover the group cadence or playback starves
 * between groups. The catalog `jitter` wins. Otherwise assume the publisher flushes each frame as
 * it's encoded, so a frame interval is the longest we wait. Undefined when the catalog declares
 * none of them.
 */
export declare function renditionJitter(config: Catalog.VideoConfig): Time.Milli | undefined;
/** The playheads involved in promoting a new rendition. */
export interface CaughtUp {
    /** The incoming rendition's playhead: the most recent timestamp it has rendered. */
    playhead: Time.Milli;
    /** The outgoing rendition's playhead, or undefined when it has rendered nothing. */
    active?: Time.Milli;
}
/**
 * Whether the incoming rendition has caught up enough to take over the picture.
 *
 * The bar is the outgoing playhead rather than the live edge, which is a moving target: the sync
 * buffer grows the moment a coarser rendition is selected, dropping live below the outgoing
 * playhead, and it runs ahead of both playheads whenever delivery is late, because the sync
 * reference only ever moves down. Barring on live would promote in the first case (replaying
 * everything between the two playheads) and stall the switch outright in the second. Waiting on
 * the outgoing playhead terminates as long as the incoming rendition decodes faster than real time;
 * one that doesn't skips its backlog after `CATCH_UP` (see the decoder).
 */
export declare function caughtUp(props: CaughtUp): boolean;
/** The rendition delays that can be present during a track handoff. */
export interface SwitchJitter {
    /** The delay required by the rendition currently on screen. */
    active?: Time.Milli;
    /** The delay required by the rendition preparing to replace it. */
    pending?: Time.Milli;
}
/** The delay Sync must cover while a rendition switch is in flight. */
export declare function switchJitter(props: SwitchJitter): Time.Milli | undefined;
//# sourceMappingURL=playhead.d.ts.map