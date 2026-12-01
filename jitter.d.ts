/** The lowest delay `"adaptive"` plays at, in ms. */
export declare const MIN_DELAY = 300;
/** Learns how late frames arrive and the playback delay that covers it. See {@link Sync}'s `"adaptive"` delay. */
export declare class JitterBuffer {
    #private;
    constructor();
    get delay(): number;
    takeLift(): number;
    rebase(by: number): void;
    stalled(late: number, now: number): void;
    short(by: number, now: number): void;
    add(late: number, now: number): number;
}
//# sourceMappingURL=jitter.d.ts.map