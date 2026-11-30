import { Time } from "@moq/net";
export declare function headroomSamples(rate: number): number;
/**
 * The ring depth for a target delay, floored at one AudioWorklet render quantum.
 *
 * `delay="instant"` reports a zero buffer, which the ring rejects outright: construction throws,
 * the worklet is left with no backend, and every later resize is gated on that backend existing, so
 * audio never recovers. Audio keeps its own floor rather than deriving its depth verbatim from a
 * buffer whose meaning is "video holds nothing".
 */
export declare function ringSamples(rate: number, delay: Time.Milli): number;
//# sourceMappingURL=latency.d.ts.map