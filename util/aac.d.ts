/**
 * The sample rates the AAC sampling frequency table lists, ascending.
 *
 * Derived from the index table above so the two can't drift, and frozen because `pickRate` reads it.
 */
export declare const SAMPLE_RATES: readonly number[];
/** Whether the sample rate is one the AAC sampling frequency table lists. */
export declare function supportsRate(rate: number): boolean;
/**
 * Snap an arbitrary sample rate up to the nearest rate in the AAC sampling frequency table, falling
 * back to the highest (96 kHz) for anything above it.
 *
 * `audioSpecificConfig` can describe an off-table rate via its escape form, but encoders only
 * accept the table rates, so capture at one of those instead of relying on the escape form.
 */
export declare function pickRate(rate: number): number;
/**
 * Build the AAC-LC AudioSpecificConfig that decoders need when frames are raw (no ADTS header).
 *
 * Standard sample rates produce the 2-byte form; non-table rates fall back to the 5-byte form
 * with an explicit 24-bit frequency. Throws for a channel count no configuration names.
 */
export declare function audioSpecificConfig(sampleRate: number, channelCount: number): Uint8Array;
//# sourceMappingURL=aac.d.ts.map