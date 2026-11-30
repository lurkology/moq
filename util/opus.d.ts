/** Full-band Opus: its highest rate, and the one to use when the source rate is unknown. */
export declare const DEFAULT_SAMPLE_RATE = 48000;
/**
 * The sample rates Opus can encode and decode at, ascending.
 *
 * Frozen because `pickRate` and `supportsRate` read this same array.
 */
export declare const SAMPLE_RATES: readonly number[];
/** Whether Opus can be configured at this sample rate. */
export declare function supportsRate(rate: number): boolean;
/**
 * Snap an arbitrary sample rate up to the nearest rate Opus supports, falling back to 48 kHz for
 * anything above the highest. Snapping up rather than down avoids throwing away bandwidth the
 * source actually had.
 */
export declare function pickRate(rate: number): number;
/** Read the codec pre-skip in 48 kHz frames from an OpusHead or dOps payload. */
export declare function preSkip(description: Uint8Array): number;
/**
 * Convert an OpusHead decoder description into an ISO BMFF dOps payload.
 *
 * Existing dOps payloads pass through unchanged so CMAF descriptions can be
 * remuxed without another format conversion.
 */
export declare function toDOps(description: Uint8Array): Uint8Array;
//# sourceMappingURL=opus.d.ts.map