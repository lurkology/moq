import type * as Catalog from "@moq/hang/catalog";
import type * as Moq from "@moq/net";
import { type Getter, type Inputs, type Readonlys, Signal } from "@moq/signals";
import type { Broadcast } from "../broadcast";
/**
 * A function that checks if a video configuration can be played.
 *
 * `Decoder.supported` is the WebCodecs probe used by `<moq-watch>`.
 */
export type Supported = (config: Catalog.VideoConfig) => Promise<boolean>;
/** A video source error that prevents choosing a usable rendition. */
export type SourceError = "unsupported";
export type Target = {
    name?: string;
    pixels?: number;
    width?: number;
    height?: number;
    bitrate?: number;
};
export type SourceInput = {
    broadcast: Getter<Broadcast | undefined>;
    target: Getter<Target | undefined>;
    supported: Getter<Supported | undefined>;
    probe: Getter<Moq.Connection.Probe | undefined>;
};
type SourceOutput = {
    catalog: Signal<Catalog.Video | undefined>;
    available: Signal<Record<string, Catalog.VideoConfig>>;
    error: Signal<SourceError | undefined>;
    track: Signal<string | undefined>;
    config: Signal<Catalog.VideoConfig | undefined>;
};
/**
 * Source handles catalog extraction, support checking, and rendition selection
 * for video playback. The Decoder consumes whichever rendition it picks.
 */
export declare class Source {
    #private;
    readonly in: Readonlys<SourceInput>;
    readonly out: Readonlys<SourceOutput>;
    constructor(props?: Inputs<SourceInput>);
    close(): void;
}
export {};
//# sourceMappingURL=source.d.ts.map