import { Time } from "@moq/net";

// An AudioWorkletProcessor renders in fixed 128-sample quanta, so a ring shallower than one can
// never be read from.
const RENDER_QUANTUM = 128;

// How far past its latency a live ring may fill before its playhead is moved. Audio that arrives early is
// still on time: where the playhead belongs is the clock's to say (see `align`), and every move of it is heard.
// The latency the ring is given steps with the device and presentation latencies, ten or so milliseconds
// at a time, and a ring held at exactly that depth skipped or parked on every step.
export function headroomSamples(rate: number): number {
	return Math.ceil(rate / 4);
}

/**
 * The ring depth for a target delay, floored at one AudioWorklet render quantum.
 *
 * `delay="instant"` reports a zero buffer, which the ring rejects outright: construction throws,
 * the worklet is left with no backend, and every later resize is gated on that backend existing, so
 * audio never recovers. Audio keeps its own floor rather than deriving its depth verbatim from a
 * buffer whose meaning is "video holds nothing".
 */
export function ringSamples(rate: number, delay: Time.Milli): number {
	return Math.max(RENDER_QUANTUM, Math.ceil(rate * Time.Second.fromMilli(delay)));
}
