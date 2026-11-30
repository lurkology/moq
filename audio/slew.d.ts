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