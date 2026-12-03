import type * as Catalog from "@moq/hang/catalog";
import type { Sync } from "../sync";
/**
 * The fragment a chunk was read out of, for an ElementDecoder, which plays fragments as the publisher made them.
 * One that holds several frames goes by its first.
 */
export declare const fragments: WeakMap<EncodedVideoChunk, Uint8Array<ArrayBufferLike>>;
/** Whether `frame` is one an ElementDecoder made for its timing, with no picture to draw. */
export declare function isPlaceholder(frame: VideoFrame): boolean;
/** The part of a VideoDecoder a rendition's pipeline drives. */
export type FrameDecoder = Pick<VideoDecoder, "state" | "decodeQueueSize" | "decode" | "configure" | "reset" | "close">;
export type ElementDecoderProps = {
    sync: Sync;
    element: HTMLVideoElement;
    /** The rendition's init segment, which its fragments follow. */
    init: Uint8Array;
    /** The picture's size, for the placeholder frames; the decoder reads the real one. */
    size: () => {
        width: number;
        height: number;
    } | undefined;
    /** Called when the element can't play the stream, after which the decoder is closed. */
    failed: () => void;
    /** Called each time the element fell behind and skipped to a keyframe; `starved` when it ran short of frames. */
    lagged: (starved: boolean) => void;
};
/**
 * Plays encoded frames through a `<video>` element with Media Source Extensions, behind the interface of a
 * VideoDecoder.
 *
 * A browser that can't paint WebCodecs frames fast enough can still play the stream itself: Firefox turns every
 * VideoFrame read into a whole-frame conversion, about 21 ms at 4K whatever is read and however, while its own
 * pipeline composites the same stream at the display's rate. That takes a rendition published as fragmented MP4,
 * whose fragments go to the element as they came, and the element's playhead is steered to the shared clock, so
 * audio and captions keep their timing. Each frame fed comes straight out as a placeholder VideoFrame, which the
 * pipeline times and counts as it does a decoded one; the element shows the picture.
 */
export declare class ElementDecoder implements FrameDecoder {
    #private;
    state: CodecState;
    readonly decodeQueueSize = 0;
    constructor(init: VideoDecoderInit, props: ElementDecoderProps);
    static supported(config: {
        codec: string;
        container: Catalog.Container;
    }): boolean;
    /** Detaches whatever a decoder left playing in `element`. */
    static release(element: HTMLVideoElement): void;
    configure(config: VideoDecoderConfig): void;
    decode(chunk: EncodedVideoChunk): void;
    reset(): void;
    /** Frames the element has shown and dropped so far. */
    quality(): {
        shown: number;
        dropped: number;
    };
    /** Stops feeding and playing. The element keeps its last picture until {@link release} or another decoder. */
    close(): void;
}
//# sourceMappingURL=element-decoder.d.ts.map