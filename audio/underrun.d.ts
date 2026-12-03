/**
 * Tells when an audio output keeps running dry, which a deeper device buffer cures.
 *
 * A device buffer covers the audio thread being held up for about as long as it is deep. Held up for longer, the
 * output plays a hole, and often its clock falls behind the wall clock by one. The ring sees none of that, since it
 * was never asked for the samples. There are two witnesses, and each misses holes the other sees: the underruns the
 * browser counts (`AudioContext.playbackStats`), and the time the output's clock has lost.
 *
 * One hold-up counts as several underruns and a lone one isn't worth the latency, so it takes trouble on several
 * checks, a second or so apart, to say so.
 */
export declare class Underruns {
    #private;
    /**
     * Check an output `played` seconds into its playback, given the underruns counted so far and how many ms its
     * clock has `lost` against the wall clock, if it can say. Reports whether it has now run dry often enough to need
     * a deeper buffer, and starts over once it has. That clock is the speaker's, which also falls behind when the
     * output's `latency`, in ms, grows: time lost to that is no hole.
     */
    check(played: number, counted: number, lost: number | undefined, latency?: number): boolean;
}
//# sourceMappingURL=underrun.d.ts.map