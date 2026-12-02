/**
 * Paints frames through WebGL, converting YUV to RGB in a shader.
 *
 * Firefox's 2D canvas converts a whole VideoFrame to RGB on the CPU for every drawImage, about 30 ms at 4K, and
 * its WebGL upload of a VideoFrame does the same. Copying the frame's planes out and uploading them as they are
 * costs a third of that.
 */
export declare class GlPainter {
    #private;
    readonly canvas: OffscreenCanvas;
    private constructor();
    static create(canvas: OffscreenCanvas): GlPainter | undefined;
    set smooth(smooth: boolean);
    /** Uploads `frame` and paints it, returning once the GPU has. The caller keeps ownership of the frame. */
    draw(frame: VideoFrame, rotation?: number, flip?: boolean): Promise<void>;
    /** Paints the last frame again, as a resized canvas needs. */
    repaint(): void;
    clear(): void;
}
//# sourceMappingURL=render-gl.d.ts.map