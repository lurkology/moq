/** Timestamps and durations are in microseconds, like WebCodecs'. */
export declare const TIMESCALE = 1000000;
/** What a sample entry needs: `avc1` with an avcC, or `av01` with an av1C. */
export type Entry = {
    type: "avc1" | "av01";
    config: Uint8Array;
    width: number;
    height: number;
};
export declare function initSegment({ type, config, width, height }: Entry): Uint8Array;
export type Sample = {
    data: Uint8Array;
    keyframe: boolean;
    /** Decode time, which only ever grows. */
    dts: number;
    /** Presentation time, which a B-frame puts before its decode time. */
    pts: number;
    duration: number;
};
/** One fragment of `samples`, which follow one another in decode order. */
export declare function fragment(sequence: number, samples: Sample[]): Uint8Array;
/**
 * An Annex B H.264 access unit as an MP4 sample (each NAL unit behind its length), and the avcC its parameter sets
 * make, when it carries them.
 */
export declare function avcSample(data: Uint8Array): {
    sample: Uint8Array;
    config?: Uint8Array;
};
/** The av1C for a codec string (`av01.P.LLT.DD[.M.CCC]`) and the keyframe that starts the stream. */
export declare function av1Config(codec: string, keyframe: Uint8Array): Uint8Array;
//# sourceMappingURL=fmp4.d.ts.map