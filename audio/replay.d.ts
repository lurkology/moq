import { Time } from "@moq/net";
import { type Delay } from "../sync";
/** An AudioWorklet render quantum, in frames. */
export declare const QUANTUM = 128;
/** One frame reaching the container consumer. */
export interface Arrival {
    /** When it arrived, on the viewer's monotonic clock, in ms. */
    at: number;
    /** Its media timestamp, in ms. */
    timestamp: number;
    /** The group that carried it. */
    group: number;
}
/** What the player resolves its delay from. */
export interface Target {
    /** The configured delay, as the element takes it. "instant" plays no audio, so it has no target. */
    delay: Exclude<Delay, "instant">;
    /** The rendition as the catalog described it: its advertised jitter. */
    config: Catalog.AudioConfig;
    /** The connection's round trip, in ms, which "auto" sizes from. Unset is no PROBE. */
    rtt?: number;
}
/** The delay a player resolves for `input`, in ms, from a real {@link Sync}. */
export declare function target(input: Target): Promise<Time.Milli>;
/** What a replay plays through. */
export interface Options {
    /** `shared` is the SharedArrayBuffer ring a cross-origin isolated page runs; `post` is the rest. */
    ring: "shared" | "post";
    /** The sample rate, in Hz. */
    rate: number;
    /**
     * The resolved delay, in ms. See {@link target}. It sizes the ring and is the consumer's max age,
     * which `Sync` sets to the delay plus a lookahead a live viewer does not configure.
     */
    delay: number;
    /**
     * How long the trace observed, from its first arrival, in ms. Rendering runs to here, so an
     * outage after the last arrival is heard rather than cut off.
     */
    duration: number;
}
/** One render quantum, as the worklet produced it. */
export interface Quantum {
    /** When it finished rendering, on the trace's clock, in ms. */
    at: number;
    /** The quantum: what the ring supplied at the front, zeros after it. Reused between yields. */
    output: Float32Array;
    /** Whether the ring was stalled after this quantum. */
    stalled: boolean;
    /** The playhead after this quantum, on the media clock, in ms. */
    timestamp: number;
}
/**
 * Play `trace` in simulated real time, yielding every render quantum from the first arrival to the
 * end of the observation.
 *
 * A group's stream finishes with its last recorded frame. The audio is a constant, never zero, so
 * what the ring did not supply is exactly the zeros at the end of a quantum, which is how the
 * harness's output tap reads a real page.
 */
export declare function replay(trace: Arrival[], options: Options): AsyncGenerator<Quantum>;
//# sourceMappingURL=replay.d.ts.map