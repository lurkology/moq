import * as Catalog from "@moq/hang/catalog";
import * as Container from "@moq/hang/container";
import { Time } from "@moq/net";
import { type Getter, type Inputs, type Readonlys, Signal } from "@moq/signals";
import type { Sync } from "../sync";
import type { Source } from "./source";
export type DecoderInput = {
    /** Whether to download the video track. Defaults to true; the parent may wire it from the renderer's output. */
    enabled: Getter<boolean>;
};
/** Constructor properties for {@link Decoder}. */
export type DecoderProps = Inputs<DecoderInput> & {
    /** Rendition selector supplying encoded video. */
    source: Source;
    /** Shared playback clock. */
    sync: Sync;
};
/** Cumulative video statistics since the decoder started. */
export interface Stats {
    /** Number of decoded frames. */
    frameCount: number;
    /** Number of encoded bytes received. */
    bytesReceived: number;
}
type DecoderOutput = {
    frame: Signal<VideoFrame | undefined>;
    timestamp: Signal<Time.Milli | undefined>;
    display: Signal<{
        width: number;
        height: number;
    } | undefined>;
    stalled: Signal<boolean>;
    stats: Signal<Stats | undefined>;
    lagged: Signal<number>;
    jitter: Signal<Time.Milli | undefined>;
    buffered: Signal<Container.BufferedRanges>;
};
/** Downloads video from a track and decodes it into {@link VideoFrame}s with WebCodecs. */
export declare class Decoder {
    #private;
    readonly in: Readonlys<DecoderInput>;
    readonly source: Source;
    readonly sync: Sync;
    readonly out: Readonlys<DecoderOutput>;
    constructor(props: DecoderProps);
    close(): void;
    static supported: typeof supported;
}
declare function supported(config: Catalog.VideoConfig): Promise<boolean>;
export {};
//# sourceMappingURL=decoder.d.ts.map