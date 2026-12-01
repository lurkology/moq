import type { Time } from "@moq/net";
import type { RenderedInit } from "./rendered";
import type { SharedRingBufferInit } from "./shared-ring-buffer";

/** Everything the main thread sends the render worklet over its port. */
export type Message = InitShared | InitPost | Data | Latency | Reset | Truncate | Align;
export type ToMain = State;

/** Init message when SharedArrayBuffer is available. */
export interface InitShared extends SharedRingBufferInit {
	type: "init-shared";
	// Where the worklet records what it rendered, kept across resizes.
	rendered: RenderedInit;
}

/** Init message for the postMessage fallback path. */
export interface InitPost {
	type: "init-post";
	channels: number;
	rate: number;
	latency: Time.Milli;
	// Buffered mode: anchor to the first frame and play through; the ring is sized to the floor and
	// the lookahead above it is held back upstream (the main thread applies the backpressure).
	buffered: boolean;
}

/** Flush the buffer and re-stall (fallback path only; shared path resets via Atomics). */
export interface Reset {
	type: "reset";
	// Echoed in every later state message, so the main thread can tell state from before the reset.
	epoch: number;
}

/**
 * Drop buffered samples at or after `timestamp`, keeping what is already due (fallback path only;
 * the shared path truncates via Atomics).
 */
export interface Truncate {
	type: "truncate";
	timestamp: Time.Micro;
}

/** Move the playhead to where the clock wants it (fallback path only; the shared path aligns via Atomics). */
export interface Align {
	type: "align";
	timestamp: Time.Micro;
	tolerance: Time.Micro;
	// The context time `timestamp` was taken at; the worklet moves it on by however long the message took.
	at: number;
	// How fast the clock runs.
	rate: number;
}

/** Audio samples sent via postMessage (fallback path only). */
export interface Data {
	type: "data";
	data: Float32Array[];
	timestamp: Time.Micro;
}

/** Latency update sent via postMessage (fallback path only). */
export interface Latency {
	type: "latency";
	latency: Time.Milli;
}

/** State update from the worklet back to main thread (fallback path only). */
export interface State {
	type: "state";
	timestamp: Time.Micro;
	stalled: boolean;
	// Whether `timestamp` is on the current timeline: it reads 0 until a frame anchors the ring.
	anchored: boolean;
	// The context time the sample at `timestamp` renders at.
	at: number;
	// What was rendered since the last state: a context time and the media timestamp then, for each quantum.
	rendered: number[];
	// Samples played off the clock's debt so far (see `AudioBuffer.gained`).
	gained: number;
	// The epoch of the last reset the worklet applied.
	epoch: number;
}
