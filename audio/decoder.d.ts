import * as Catalog from "@moq/hang/catalog";
import * as Container from "@moq/hang/container";
import { Time } from "@moq/net";
import { type Getter, type Inputs, type Readonlys, Signal } from "@moq/signals";
import { type Sync } from "../sync";
import type { Source } from "./source";
export type DecoderInput = {
    enabled: Getter<boolean>;
};
/** Constructor properties for {@link Decoder}. */
export type DecoderProps = Inputs<DecoderInput> & {
    /** Rendition selector supplying encoded audio. */
    source: Source;
    /** Shared playback clock. */
    sync: Sync;
};
type DecoderOutput = {
    context: Signal<AudioContext | undefined>;
    root: Signal<AudioNode | undefined>;
    sampleRate: Signal<number | undefined>;
    stats: Signal<Stats | undefined>;
    timestamp: Signal<Time.Milli | undefined>;
    stalled: Signal<boolean>;
    buffered: Signal<Container.BufferedRanges>;
};
/** Cumulative audio statistics since the decoder started. */
export interface Stats {
    /** Number of encoded bytes received. */
    bytesReceived: number;
}
/**
 * Downloads audio from a track and emits it to an AudioContext.
 *
 * The user is responsible for hooking up audio to speakers, an analyzer, etc.
 */
export declare class Decoder {
    #private;
    readonly in: Readonlys<DecoderInput>;
    readonly source: Source;
    readonly sync: Sync;
    readonly out: Readonlys<DecoderOutput>;
    constructor(props: DecoderProps);
    reset(): void;
    close(): void;
    static supported: typeof supported;
}
declare function supported(config: Catalog.AudioConfig): Promise<boolean>;
export {};
//# sourceMappingURL=decoder.d.ts.map