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
    /** Drop the stretch, as when something else moved the playhead. */
    reset(): void;
    /**
     * Fill `output` with the input played at `speed`, and return how many input samples that consumed, or undefined
     * when `available` input past the playhead isn't enough to make it. Once `speed` is back inside `STRETCH_ABOVE`, it
     * winds the stretch down and then copies the input through, with `engaged` false once it has.
     */
    process(output: Float32Array[], speed: number, read: Source, available: number): number | undefined;
}
//# sourceMappingURL=stretch.d.ts.map