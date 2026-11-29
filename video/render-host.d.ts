import type * as Catalog from "@moq/hang/catalog";
/** Messages from a {@link RenderHost} to its worker. */
export type Message = {
    type: "init";
    canvas: OffscreenCanvas;
} | {
    type: "resize";
    width: number;
    height: number;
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
    get width(): number;
    get height(): number;
    resize(width: number, height: number): void;
    /** Takes ownership of `frame`. */
    draw(frame: VideoFrame, video?: Catalog.Video): void;
    clear(): void;
}
//# sourceMappingURL=render-host.d.ts.map