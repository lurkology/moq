import type { Effect } from "@moq/signals";
export interface GraphOptions {
    max?: number;
    samples?: number;
    color?: string;
    format?: (v: number) => string;
}
export interface Graph {
    el: HTMLElement;
    push(value: number | undefined): void;
}
/**
 * A rolling time-series sparkline. Samples scroll right-to-left and the area
 * under the line is filled with a fading gradient. Redraws are event-driven:
 * each `push` and any canvas resize triggers a repaint (no animation loop).
 */
export declare function graph(parent: Effect, title: string, opts?: GraphOptions): Graph;
//# sourceMappingURL=graph.d.ts.map