/** Turns the alignment errors of a live ring into the speed its reader plays at. */
export declare class Slew {
    #private;
    constructor(rate: number);
    /** Folds in an error in samples, the clock's position less the playhead's, and returns the speed to read at. */
    update(error: number): number;
    reset(): void;
}
/**
 * Fades the edges of a quantum a live reader filled `count` samples of: in from the start when the one before was
 * silent, and out at the end when it ran dry partway. Returns whether this one ends in silence.
 */
export declare function edges(output: Float32Array[], count: number, rate: number, silent: boolean): boolean;
/**
 * Takes the clicks out of what a live reader plays around the moves that aren't its own. A playhead that something
 * else moves, or stops, mid-sound leaves a step in the output: the samples that would have played next are kept and
 * faded out under whatever plays instead. And sound that starts mid-waveform after a gap the writer filled with
 * zeros is faded in, which `edges` only does after the reader's own silence.
 */
export declare class Declick {
    #private;
    constructor(channels: number, rate: number);
    /** Keep what `fill` copies of the samples that would have played next, of the `n` asked; it returns how many. */
    keep(fill: (into: Float32Array[], n: number) => number): void;
    /** Lay what was kept, fading out, under the start of a quantum that holds `count` samples, which fade in over it. */
    tail(output: Float32Array[], count: number): void;
    /** Sound starts at sample `from` of the quantum being filled, after a gap. */
    rise(from: number): void;
    /** Fade in the sound that `rise` said starts in this quantum, or started in the last and is still rising. */
    onset(output: Float32Array[]): void;
}
/** The speed in parts per million, as the shared ring keeps it. */
export declare function speedPpm(speed: number): number;
/**
 * How one render quantum of `frames` reads from a playhead `phase` samples past its integer position at `speed`:
 * the step between the samples it reads and how many whole samples it consumes. Back at unity speed the step
 * lands the playhead on a whole sample, after which reads are exact copies again.
 */
export declare function plan(phase: number, speed: number, frames: number): {
    step: number;
    consumed: number;
    phase: number;
};
/**
 * Fills `out` with `src` read from `phase` samples past `read`, `step` apart, through a Catmull-Rom spline, which
 * keeps the highs a linear blend would dull. `slot` maps a ring position to its index. It reads one sample before
 * `read` and up to two past the samples `plan` consumes, so a reader needs `consumed + 3` buffered.
 */
export declare function resample(src: Float32Array, slot: (position: number) => number, read: number, phase: number, step: number, out: Float32Array): void;
//# sourceMappingURL=slew.d.ts.map