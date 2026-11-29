/** Tracks decoder callbacks discarded during initial playback setup. */
export declare class Warmup {
    #private;
    /** Create a warm-up window containing `callbacks` decoder callbacks. */
    constructor(callbacks: number);
    /** Consume one callback and report whether it belongs to the warm-up window. */
    drop(): boolean;
}
//# sourceMappingURL=warmup.d.ts.map