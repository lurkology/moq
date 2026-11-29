/**
 * The `<moq-watch>` custom element: a broadcast player driven by HTML attributes.
 *
 * Side-effectful: importing this registers the element.
 *
 * @module
 */
import type * as Catalog from "@moq/hang/catalog";
import type { Time } from "@moq/net";
import * as Moq from "@moq/net";
import { Effect, Signal } from "@moq/signals";
import type * as Audio from "./audio";
import { type Broadcast, type CatalogFormat } from "./broadcast";
import { Player } from "./player";
import type { Delay, Sync } from "./sync";
import type * as Text from "./text";
import type * as Video from "./video";
declare const OBSERVED: readonly ["url", "name", "paused", "volume", "muted", "visible", "announced", "delay", "buffer", "reload", "latency", "latency-min", "jitter", "catalog-format", "captions"];
type Observed = (typeof OBSERVED)[number];
/** Parse the element's catalog-format attribute. */
export declare function parseCatalogFormat(value: string | null): CatalogFormat | undefined;
export default class MoqWatch extends HTMLElement {
    #private;
    static observedAttributes: readonly ["url", "name", "paused", "volume", "muted", "visible", "announced", "delay", "buffer", "reload", "latency", "latency-min", "jitter", "catalog-format", "captions"];
    /**
     * The relay connection, shared with every other element on the page pointing at the
     * same URL. Its `origin` is where the broadcasts live.
     */
    connection: Moq.Connection;
    /** Headless playback pipeline behind this element. */
    readonly player: Player;
    broadcast: Broadcast;
    /** Downloads and decodes the video track. `video.source` picks the rendition. */
    video: Video.Decoder;
    /** Downloads and decodes the audio track. `audio.source` picks the rendition. */
    audio: Audio.Decoder;
    /** Paints decoded frames to the nested <canvas>. */
    renderer: Video.Renderer;
    /** Plays decoded samples through the speakers. */
    emitter: Audio.Emitter;
    /** Selects the caption track. `text.out.available` lists the renditions for a picker. */
    text: Text.Source;
    /** Renders the selected text cues into an overlay above the canvas. */
    textRenderer: Text.Renderer;
    /** Keeps audio and video playing at the configured delay. */
    sync: Sync;
    readonly controls: {
        paused: Signal<boolean>;
        volume: Signal<number>;
        muted: Signal<boolean>;
        visible: Signal<Video.Visible>;
        delay: Signal<Delay>;
        buffer: Signal<Time.Milli>;
        target: Signal<Video.Target | undefined>;
        captions: Signal<string | undefined>;
    };
    /**
     * Effects scoped to this element's lifetime, closed on disconnect.
     *
     * Public because the element is the top of the tree: it's where an application hangs its own
     * reactivity. The components underneath keep theirs private, so `close()` is the only handle.
     */
    readonly signals: Effect;
    constructor();
    connectedCallback(): void;
    disconnectedCallback(): void;
    attributeChangedCallback(name: Observed, oldValue: string | null, newValue: string | null): void;
    get url(): URL | undefined;
    set url(value: string | URL | undefined);
    get name(): Moq.Path.Valid;
    set name(value: string | Moq.Path.Valid);
    get paused(): boolean;
    set paused(value: boolean);
    get volume(): number;
    set volume(value: number);
    get muted(): boolean;
    set muted(value: boolean);
    get visible(): Video.Visible;
    set visible(value: Video.Visible);
    get announced(): boolean;
    set announced(value: boolean);
    /**
     * How far playback trails the live edge, in milliseconds. See {@link Delay}.
     *
     * `"auto"` (the default) sizes the jitter buffer from the connection RTT. `"adaptive"` also learns
     * a floor from how late frames arrive. `"instant"` drops the clock instead: video paints the moment
     * it decodes and audio is disabled.
     */
    get delay(): Delay;
    set delay(value: Delay);
    /**
     * Future-dated media held beyond the live edge before playback skips ahead, in milliseconds.
     *
     * Zero (the default) minimizes latency. A larger value enables buffered playback: build up a
     * buffer from future-dated frames (e.g. TTS written faster than real-time) and only skip ahead
     * once they would sit further than `delay + buffer` past the playhead. Call `reset()` at each
     * utterance boundary.
     */
    get buffer(): Time.Milli;
    set buffer(value: Time.Milli);
    set latency(_value: unknown);
    set latencyMin(_value: unknown);
    /** The jitter buffer in milliseconds. */
    get jitter(): Time.Milli;
    set jitter(_value: unknown);
    /**
     * Re-anchor playback at an utterance boundary in buffered mode: reset the sync reference
     * and flush the audio buffer so the next utterance plays from its own first frame.
     */
    reset(): void;
    get catalogFormat(): CatalogFormat | undefined;
    set catalogFormat(value: CatalogFormat | undefined);
    /**
     * The active catalog. Assign directly when `catalogFormat` is `"manual"`;
     * for `"hang"` and `"msf"` this is overwritten by the fetch loop.
     */
    get catalog(): Catalog.Root | undefined;
    set catalog(value: Catalog.Root | undefined);
    /**
     * The selected caption track name, or `undefined` for off (the default). Captions are opt-in:
     * assign a track name from `text.out.available` to turn them on. See the `text` source for the
     * list of renditions the broadcast publishes.
     */
    get captions(): string | undefined;
    set captions(value: string | undefined);
}
declare global {
    interface HTMLElementTagNameMap {
        "moq-watch": MoqWatch;
    }
}
export {};
//# sourceMappingURL=element.d.ts.map