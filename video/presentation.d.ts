import type * as Catalog from "@moq/hang/catalog";
type VideoDimensions = {
    width: number;
    height: number;
};
/** Canvas transform and source dimensions for a video presentation. */
export type CanvasPresentationTransform = {
    matrix: [number, number, number, number, number, number];
    source: VideoDimensions;
};
/** Return dimensions after applying a clockwise quarter-turn. */
export declare function rotateVideoDimensions(dimensions: VideoDimensions, rotation?: number): VideoDimensions;
/** Return the canvas transform needed to render a catalog video presentation. */
export declare function canvasPresentationTransform(output: VideoDimensions, video?: Pick<Catalog.Video, "rotation" | "flip">): CanvasPresentationTransform;
export {};
//# sourceMappingURL=presentation.d.ts.map