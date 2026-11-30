/* @ts-self-types="./stalled.d.ts" */
import { Time } from "@moq/net";
/** How many frame intervals of lag mark a rendition stalled. */
export const SET_INTERVALS = 3;
/** Consecutive on-time frames required to clear a stall. */
export const CLEAR_FRAMES = 3;
/** Frame interval used when the catalog does not advertise a framerate. */
export const DEFAULT_INTERVAL = Time.Micro.fromMilli(33);
/** A positive frame interval, falling back to {@link DEFAULT_INTERVAL}. */
export function interval(value) {
    return value > 0 ? value : DEFAULT_INTERVAL;
}
/** Frame interval implied by a catalog framerate, or {@link DEFAULT_INTERVAL}. */
export function intervalFromFps(fps) {
    if (fps === undefined || !Number.isFinite(fps) || fps <= 0)
        return DEFAULT_INTERVAL;
    const value = Time.Micro.fromSecond((1 / fps));
    return Number.isFinite(value) && value >= 0.0005 && value < 2 ** 64 * 1_000_000 ? value : DEFAULT_INTERVAL;
}
/**
 * Hysteresis around the catalog `stalled` bit.
 *
 * Set once lag exceeds a few frame intervals; clear only after a run of on-time
 * frames. Idle or undemanded broadcasts are never stalled.
 */
export class Detector {
    #on = false;
    #recover = 0;
    /** Whether the rendition is currently stalled. */
    get stalled() {
        return this.#on;
    }
    /** The catalog value: `true` while stalled, omitted otherwise. */
    flag() {
        return this.#on ? true : undefined;
    }
    /** Feed one sample. Returns whether the catalog flag changed. */
    observe(sample) {
        if (sample.idle || !sample.demand)
            return this.#clear();
        const frame = interval(sample.interval);
        const lag = Math.max(sample.mediaLag, sample.quiet);
        const over = lag > frame * SET_INTERVALS;
        const onTime = lag <= frame;
        if (!this.#on) {
            if (!over)
                return false;
            this.#on = true;
            this.#recover = 0;
            return true;
        }
        if (!onTime) {
            this.#recover = 0;
            return false;
        }
        if (!sample.frame)
            return false;
        this.#recover++;
        if (this.#recover < CLEAR_FRAMES)
            return false;
        return this.#clear();
    }
    #clear() {
        this.#recover = 0;
        if (!this.#on)
            return false;
        this.#on = false;
        return true;
    }
}
//# sourceMappingURL=stalled.js.map