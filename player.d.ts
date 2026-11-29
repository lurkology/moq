import type * as Catalog from "@moq/hang/catalog";
import type * as Moq from "@moq/net";
import { Time } from "@moq/net";
import { type Getter, type Inputs, type Readonlys } from "@moq/signals";
import * as Audio from "./audio";
import { Broadcast, type CatalogFormat } from "./broadcast";
import { type Delay, Sync } from "./sync";
import * as Text from "./text";
import * as Video from "./video";
/** Inputs for a complete broadcast playback pipeline. */
export type PlayerInput = {
    /** Origin that supplies the broadcast. */
    origin: Getter<Moq.Origin.Table | undefined>;
    /** Broadcast path relative to the origin. */
    name: Getter<Moq.Path.Valid>;
    /** Whether the pipeline may subscribe. */
    enabled: Getter<boolean>;
    /** Wait for a broadcast announcement before subscribing. */
    announced: Getter<boolean>;
    /** Catalog format override, or automatic detection when absent. */
    catalogFormat: Getter<CatalogFormat | undefined>;
    /** Catalog supplied when the format is `manual`. */
    catalog: Getter<Catalog.Root | undefined>;
    /** Connection probe used for rendition selection and delay. */
    probe: Getter<Moq.Connection.Probe | undefined>;
    /** Canvas to paint video into. */
    canvas: Getter<HTMLCanvasElement | undefined>;
    /** Container to render captions into. */
    container: Getter<HTMLElement | undefined>;
    /** Pause media and captions. */
    paused: Getter<boolean>;
    /** Speaker volume from zero to one. */
    volume: Getter<number>;
    /** Silence audio and stop its download. */
    muted: Getter<boolean>;
    /** Canvas visibility policy for video downloads. */
    visible: Getter<Video.Visible>;
    /** Playback distance from the live edge. */
    delay: Getter<Delay>;
    /** Future-dated media held beyond the live edge. */
    buffer: Getter<Time.Milli>;
    /** Desired video rendition or quality limits. */
    target: Getter<Video.Target | undefined>;
    /** Selected caption track, or undefined for off. */
    captions: Getter<string | undefined>;
};
/** Constructor options for {@link Player}; omitted controls use the element defaults. */
export type PlayerProps = Inputs<PlayerInput>;
/** Owns the broadcast, synchronized media pipelines, and their download policy. */
export declare class Player {
    #private;
    /** Inputs wired into the pipeline. Pass signals to change them after construction. */
    readonly in: Readonlys<PlayerInput>;
    /** Broadcast subscription and effective catalog. */
    readonly broadcast: Broadcast;
    /** Shared audio, video, and caption clock. */
    readonly sync: Sync;
    /** Selected caption rendition. */
    readonly text: Text.Source;
    /** Video decoder; `video.source` selects its rendition. */
    readonly video: Video.Decoder;
    /** Audio decoder; `audio.source` selects its rendition. */
    readonly audio: Audio.Decoder;
    /** Canvas video output. */
    readonly renderer: Video.Renderer;
    /** Speaker audio output. */
    readonly emitter: Audio.Emitter;
    /** Caption overlay output. */
    readonly textRenderer: Text.Renderer;
    constructor(props?: PlayerProps);
    /** Re-anchor buffered playback at a content boundary. */
    reset(): void;
    /** Release all subscriptions and media resources. */
    close(): void;
}
//# sourceMappingURL=player.d.ts.map