import { Time } from "@moq/net";
import { type Getter } from "@moq/signals";
/**
 * Unified interface for the audio buffer between the main thread and the AudioWorklet.
 *
 * Two implementations exist:
 *   - `SharedAudioBuffer`: backed by SharedArrayBuffer, lock-free writes via Atomics.
 *   - `PostAudioBuffer`: backed by postMessage transfer (the fallback when SAB is unavailable).
 *
 * Use `createAudioBuffer()` to pick the right implementation automatically.
 */
/** A playhead and the time on the context's clock the sample there renders at. */
export type Playhead = {
    timestamp: Time.Micro;
    at: number;
};
export interface AudioBuffer {
    readonly rate: number;
    readonly channels: number;
    /** Insert audio samples at the given timestamp. Handles out-of-order writes. */
    insert(timestamp: Time.Micro, data: Float32Array[]): void;
    /** Update the target latency in samples. */
    setLatency(samples: number): void;
    /** Flush buffered samples and re-stall, ready to anchor the next utterance (buffered mode). */
    reset(): void;
    /**
     * Drop buffered samples at or after `timestamp`, keeping what is already due.
     *
     * Used when a new track takes over the timeline: its samples overwrite the slots they land on,
     * but the previous track's write-ahead tail would otherwise play once the new audio runs out.
     * Unlike `reset()` this keeps playing, so there's no gap at the handover.
     */
    truncate(timestamp: Time.Micro): void;
    /**
     * Move the playhead to `timestamp`, the sample that should be rendering at context time `at`, when it is
     * further than `tolerance` from it: skip ahead, or hold in silence. Does nothing while stalled. In between, it
     * plays at `rate`, the clock's own speed.
     */
    align(timestamp: Time.Micro, tolerance: Time.Micro, at: number, rate: number): void;
    /**
     * Where the playhead is and the time on `context`'s clock its sample renders at, or undefined while it isn't
     * playing. The playhead moves a device buffer at a time, a tenth of a second on some outputs; so does the context's
     * clock, alongside it.
     */
    playhead(context: BaseAudioContext): Playhead | undefined;
    /**
     * The media timestamp the ring was rendering at context time `at`, from what the worklet recorded it rendered, or
     * undefined when that wasn't recorded or was on another timeline.
     */
    rendered(at: number): Time.Micro | undefined;
    /**
     * Samples the reader has played off the clock's debt so far, wrapping at 2^32: how much further than real time
     * its stretch has read, which falls short of the speed asked where the audio won't hide a skip. Undefined until
     * it has said.
     */
    gained(): number | undefined;
    /**
     * Resolve once the playhead is near enough to decode a frame at `timestamp`. In buffered mode this
     * applies backpressure: it stays pending while decoding `timestamp` would run more than the latency
     * floor ahead of the playhead, so the caller holds the (encoded) frame instead of decoding it too
     * far ahead of the floor-sized ring. Resolves immediately when not buffered (the ring bounds itself).
     * Resolves early, releasing the wait, once `signal` aborts.
     */
    wait(timestamp: Time.Micro, signal: AbortSignal): Promise<void>;
    /** Current playback timestamp (derived from reader position). */
    readonly timestamp: Getter<Time.Micro>;
    /** Whether the buffer is stalled (waiting to fill). */
    readonly stalled: Getter<boolean>;
    /** Release any resources (event listeners, intervals, etc.). */
    close(): void;
}
/** Returns true when SharedArrayBuffer is available and usable in the current context. */
export declare function supportsSharedArrayBuffer(): boolean;
/**
 * Create the best audio buffer implementation for the current environment.
 * Picks `SharedAudioBuffer` when possible, falling back to `PostAudioBuffer`.
 */
export declare function createAudioBuffer(worklet: AudioWorkletNode, channels: number, rate: number, latencySamples: number, buffered?: boolean): AudioBuffer;
//# sourceMappingURL=buffer.d.ts.map