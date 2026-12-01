/** Render quanta kept: about 2.7 s at 48 kHz, past any output latency. */
export declare const RENDERED = 1024;
/** The shared history the worklet writes and the main thread reads. */
export interface RenderedInit {
    times: SharedArrayBuffer;
    reads: SharedArrayBuffer;
    count: SharedArrayBuffer;
}
export declare function allocRendered(): RenderedInit;
/** AudioWorklet side. */
export declare class RenderedWriter {
    #private;
    constructor(init: RenderedInit);
    record(at: number, read: number, timeline: number): void;
}
/** Main thread side: the read position, between two samples if need be, that was rendering at context time `at`. */
export declare class RenderedReader {
    #private;
    constructor(init: RenderedInit);
    at(at: number): {
        read: number;
        timeline: number;
    } | undefined;
}
/** The postMessage path's copy: pairs of context time and media timestamp, as the worklet sends them. */
export declare class RenderedLog {
    #private;
    add(pairs: number[]): void;
    clear(): void;
    /** The media timestamp, in microseconds, that was rendering at context time `at`. */
    at(at: number): number | undefined;
}
//# sourceMappingURL=rendered.d.ts.map