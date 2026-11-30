import * as z from "@zod/mini";
/**
 * The broadcast's one continuous clock, advertised at the catalog root.
 *
 * `wall` is the wall-clock time of PTS zero, in `timescale` units since the moq epoch
 * ({@link MOQ_EPOCH_UNIX_MILLIS}, 2020-01-01). Every media track and the archive index refer
 * to this one mapping after timescale conversion, so there are no competing wall epochs. The
 * publisher fixes it once and never overwrites it: a discontinuity marker is a delivery event,
 * not a new epoch, and a system-clock adjustment never retimes it. It is independent of the
 * `archive` entry: a live-only publisher exposes its clock without creating a segment index.
 */
export declare const ClockSchema: z.ZodMiniObject<{
    wall: z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">;
    timescale: z.ZodMiniDefault<z.ZodMiniNumber<number>>;
}, z.core.$strip>;
/** The broadcast's one continuous clock. */
export type Clock = z.infer<typeof ClockSchema>;
/**
 * The wall-clock time of `pts`, given in `ptsTimescale` units per second, under the broadcast's
 * fixed clock mapping (`wall + pts` after conversion into the clock's timescale).
 *
 * Throws on a zero timescale, a non-integer or unsafe value, or a result outside the JSON-safe
 * integer range, rather than truncating.
 */
export declare function wallClockTime(clock: Clock, pts: number, ptsTimescale: number): Date;
//# sourceMappingURL=clock.d.ts.map