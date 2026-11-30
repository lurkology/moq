export type Size = {
    width: number;
    height: number;
};
/**
 * The canvas size to paint `display` at: the picture fitted into `box` (device pixels) times `scale`, never
 * larger than the source. A canvas that holds every source pixel of a 4K picture shown at 1000px costs a software
 * renderer its frame rate converting pixels nobody sees.
 */
export declare function backing(display: Size, box: Size | undefined, scale: number): Size;
/**
 * Steps the paint down from the sharpest level while the median draw runs over budget, then stays. When no level
 * keeps up, settles on the fastest, unless a sharper one is within 10% of it.
 */
export declare class Ladder {
    #private;
    get scale(): number;
    get smooth(): boolean;
    /** Records one draw's duration; true when the level changed. */
    record(ms: number): boolean;
    reset(): void;
}
//# sourceMappingURL=backing.d.ts.map