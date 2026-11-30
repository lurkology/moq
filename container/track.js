/* @ts-self-types="./track.d.ts" */
/**
 * Track properties for the media tracks a hang broadcast publishes.
 *
 * The TypeScript twin of `hang::container::track_info`; keep the two in step, since a browser
 * publisher and a Rust one feed the same relays and the same segmented egress.
 *
 * @module
 */
import { Time } from "@moq/net";
// How long a media track asks its publisher (and, through TRACK_INFO, every relay) to keep a
// non-latest group fetchable. Must match `hang::container::MAX_AGE` in
// rs/hang/src/container/frame.rs.
const MAX_AGE_MS = Time.Milli(30_000);
/**
 * Track properties for a track carrying media frames, for `Request.accept`.
 *
 * Pins the timescale to microseconds (the timestamps hang's containers stamp), and declares a
 * retention long enough for a FETCH-based consumer to reach back over a full playlist window: a
 * segmented egress (HLS/DASH) may only advertise segments a fetch can still reach, and a standard
 * player starts several target durations behind live. Every media track a publisher accepts should
 * use this rather than the bare defaults, which are sized for the catalog and timeline: both are
 * read at the live edge, which is retained unconditionally, so neither pays for history it never
 * serves.
 *
 * Options override that retention; see {@link TrackInfoOptions.maxAge}.
 */
export function trackInfo(options) {
    return {
        timescale: Time.Timescale.MICRO,
        maxAge: options.maxAge ?? MAX_AGE_MS,
        priority: options.priority,
    };
}
//# sourceMappingURL=track.js.map