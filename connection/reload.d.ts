import * as Time from "../time.ts";
/**
 * Exponential backoff settings for the reconnect loop.
 *
 * The delays carry jitter, so a fleet of tabs knocked offline together doesn't reconnect in
 * lockstep. Every failure is retried; {@link ReloadDelay.timeout} is what stops the current
 * URL. A new URL or a disable/re-enable starts another sequence.
 */
export type ReloadDelay = {
    /** The delay before reconnecting (default: 1000ms). */
    initial?: Time.Milli;
    /** The multiplier for the delay (default: 2). */
    multiplier?: number;
    /** The maximum delay (default: 5000ms). */
    max?: Time.Milli;
    /**
     * Maximum total time to spend retrying the current URL before giving up
     * (default: 10000ms). Resets after each successful connection, a URL change, or a
     * disable/re-enable. Set to 0 for unlimited retries.
     */
    timeout?: Time.Milli;
};
/** Current state of a reconnecting connection. */
export type ReloadStatus = "connecting" | "connected" | "disconnected";
//# sourceMappingURL=reload.d.ts.map