import { type Getter, type Inputs, type Readonlys } from "@moq/signals";
import type { Sync } from "../sync";
import type { Source } from "./source";
export type RendererInput = {
    container: Getter<HTMLElement | undefined>;
    enabled: Getter<boolean>;
};
/** Constructor properties for {@link Renderer}. */
export type RendererProps = Inputs<RendererInput> & {
    /** Caption rendition selector. */
    source: Source;
    /** Shared playback clock. */
    sync: Sync;
};
/**
 * Subscribes to the selected caption track, parses each cue, and renders it into an overlay element
 * via [media-captions](https://github.com/vidstack/captions).
 *
 * There is no WebCodecs decoder for text, so this parses cue payloads directly. Cues are scheduled
 * against the shared {@link Sync} clock (not wall time) so they line up with the audio/video frames.
 * A caption-only broadcast (no audio/video to anchor the clock) shows nothing until media arrives.
 */
export declare class Renderer {
    #private;
    readonly source: Source;
    readonly sync: Sync;
    readonly in: Readonlys<RendererInput>;
    constructor(props: RendererProps);
    close(): void;
}
//# sourceMappingURL=renderer.d.ts.map