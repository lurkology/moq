/** Format a bitrate (bits per second) as Mbps/kbps/bps. */
export declare function formatBitrate(bps: number): string;
/** Format a bandwidth estimate with a direction arrow, or null if unavailable. */
export declare function formatBandwidth(bps: number | undefined, dir: "up" | "down"): string | null;
/** Format a duration in milliseconds, switching to seconds past 1s. */
export declare function formatMillis(ms: number): string;
/** Format an audio sample rate (Hz) as kHz. */
export declare function formatHz(hz: number): string;
/** Format a frame rate. */
export declare function formatFps(fps: number): string;
//# sourceMappingURL=format.d.ts.map