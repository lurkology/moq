import { Time } from "@moq/net";
import { type Getter, type Inputs, type Readonlys, Signal } from "@moq/signals";
import type { Decoder } from "./decoder";
/**
 * Controls when video is downloaded relative to the canvas position.
 *
 * - `"never"`: never download video.
 * - `"always"`: always download video, regardless of the canvas position or tab visibility.
 * - a CSS length (`"0px"`, `"200px"`, `"100%"`, ...): download while the canvas is within
 *   that distance of the viewport (used as the {@link IntersectionObserver} `rootMargin`) and
 *   the tab is visible. `"0px"` means strictly on screen; larger values pre-warm the video
 *   before it scrolls in.
 */
export type Visible = "never" | "always" | (string & {});
export type RendererInput = {
    canvas: Getter<HTMLCanvasElement | undefined>;
    visible: Getter<Visible>;
};
/** Constructor properties for {@link Renderer}. */
export type RendererProps = Inputs<RendererInput> & {
    /** Decoder supplying video frames. */
    decoder: Decoder;
};
type RendererOutput = {
    frame: Signal<VideoFrame | undefined>;
    timestamp: Signal<Time.Milli | undefined>;
    drawn: Signal<number>;
    visible: Signal<boolean>;
};
export declare class Renderer {
    #private;
    readonly decoder: Decoder;
    readonly in: Readonlys<RendererInput>;
    readonly out: Readonlys<RendererOutput>;
    constructor(props: RendererProps);
    close(): void;
}
export {};
//# sourceMappingURL=renderer.d.ts.map