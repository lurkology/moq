export type Level = "full" | "partial" | "none";
export type Codec = {
    hardware?: boolean;
    software: boolean;
};
export type Audio = {
    aac: boolean;
    opus: Level;
};
export type Video = {
    h264: Codec;
    h265: Codec;
    vp8: Codec;
    vp9: Codec;
    av1: Codec;
};
export type Full = {
    webtransport: Level;
    audio: {
        decoding: Audio;
        render: boolean;
    };
    video: {
        decoding: Video | undefined;
        render: boolean;
    };
};
export declare function isSupported(): Promise<Full>;
//# sourceMappingURL=index.d.ts.map