import type * as Catalog from "@moq/hang/catalog";
import type { Size } from "./backing";
/** Messages from a {@link RenderHost} to its worker. */
export type Message = {
    type: "init";
    canvas: OffscreenCanvas;
} | {
    type: "resize";
    display: Size;
    box?: Size;
} | {
    type: "clear";
} | {
    type: "frame";
    frame: VideoFrame;
    rotation?: number;
    flip?: boolean;
};
/**
 * Paints frames on a canvas from a worker through an OffscreenCanvas.
 *
 * Drawing a VideoFrame can cost more than a frame interval: Firefox converts a software-decoded 4K frame on the CPU
 * every time one is read, about 25ms. On the main thread that starves everything else on the page; here it only
 * costs frames. A draw in flight holds the next frame back, and a newer one replaces it, so a slow draw drops frames
 * rather than falling behind.
 */
export declare class RenderHost {
    #private;
    private constructor();
    /**
     * The host for `canvas`, made on first use. Undefined where the browser can't render from a worker, or the
     * canvas already has a context of its own, so the caller draws on the main thread.
     */
    static for(canvas: HTMLCanvasElement): RenderHost | undefined;
    /** Whether a draw is still in flight, so a frame handed over now waits for it. */
    get busy(): boolean;
    /** How many frames a newer one replaced while a draw was in flight. */
    get dropped(): number;
    /** Sizes the canvas for a `display` picture shown in `box`, in device pixels; the worker picks the scale. */
    resize(display: Size, box?: Size): void;
    /** Called with how long each frame took from coming due (`performance.now()`, given to {@link draw}) to drawn. */
    set ondrawn(callback: ((ms: number) => void) | undefined);
    /** Takes ownership of `frame`. */
    draw(frame: VideoFrame, video?: Catalog.Video, due?: number): void;
    clear(): void;
}
//# sourceMappingURL=render-host.d.ts.map