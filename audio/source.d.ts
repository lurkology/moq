import type * as Catalog from "@moq/hang/catalog";
import type * as Moq from "@moq/net";
import { type Getter, type Inputs, type Readonlys, Signal } from "@moq/signals";
import type { Broadcast } from "../broadcast";
export type Target = {
    name?: string;
};
/**
 * A function that checks if an audio configuration can be played.
 *
 * `Decoder.supported` is the WebCodecs probe used by `<moq-watch>`.
 */
export type Supported = (config: Catalog.AudioConfig) => Promise<boolean>;
export type SourceInput = {
    broadcast: Getter<Broadcast | undefined>;
    target: Getter<Target | undefined>;
    supported: Getter<Supported | undefined>;
};
type SourceOutput = {
    catalog: Signal<Catalog.Audio | undefined>;
    available: Signal<Record<string, Catalog.AudioConfig>>;
    track: Signal<string | undefined>;
    config: Signal<Catalog.AudioConfig | undefined>;
    jitter: Signal<Moq.Time.Milli | undefined>;
};
/**
 * Source handles catalog extraction, support checking, and rendition selection
 * for audio playback. The Decoder consumes whichever rendition it picks.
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