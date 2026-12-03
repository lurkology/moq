/** Speeds this far from unity are stretched; closer ones are left to `Slew`. */
export declare const STRETCH_ABOVE = 0.01;
/** Reads a live ring's samples at its playhead's offset `i` (negative reaches back). */
export type Source = (channel: number, i: number) => number;
export declare class Stretch {
    #private;
    readonly channels: number;
    constructor(channels: number, rate: number);
    /** Whether a stretch is under way: its output has to play out before the ring is read directly again. */
    get engaged(): boolean;
    /** The input a call may read past the playhead, beyond what it consumes. */
    get lookahead(): number;
    /** Where in the input, in samples past the playhead, the next sample out of the stretch comes from. */
    get next(): number;
    /**
     * Copy up to `n` of the samples it would play next into `into` without playing them, and return how many: what
     * a fade out goes on with when the ring cuts the stretch short.
     */
    peek(into: Float32Array[], n: number): number;
    /** Drop the stretch, as when something else moved the playhead. */
    reset(): void;
    /**
     * Fill `output` with the input played at `speed`, and return how many input samples that consumed and how many
     * output samples it filled, or undefined when it isn't under way and won't start: at unity, or with too little input
     * past the playhead (`available`) to. Once `speed` is back inside `STRETCH_ABOVE`, or the input runs short, it winds
     * the stretch down and then copies the input through, with `engaged` false once it has; input that runs out
     * altogether fades the last frame out, and leaves the rest of the output unfilled.
     */
    process(output: Float32Array[], speed: number, read: Source, available: number): {
        consumed: number;
        filled: number;
    } | undefined;
}
//# sourceMappingURL=stretch.d.ts.map