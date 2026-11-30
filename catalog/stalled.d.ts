import { Time } from "@moq/net";
/** How many frame intervals of lag mark a rendition stalled. */
export declare const SET_INTERVALS = 3;
/** Consecutive on-time frames required to clear a stall. */
export declare const CLEAR_FRAMES = 3;
/** Frame interval used when the catalog does not advertise a framerate. */
export declare const DEFAULT_INTERVAL: Time.Micro;
/** One observation of a rendition's source versus what the transport has accepted. */
export interface Sample {
    /** This observation completes a newly accepted frame. */
    frame: boolean;
    /** Newest captured timestamp minus newest timestamp handed to the transport. */
    mediaLag: Time.Micro;
    /** Wall time since the source last delivered a frame, in microseconds. */
    quiet: Time.Micro;
    /** One frame interval. The set threshold is {@link SET_INTERVALS} of these. */
    interval: Time.Micro;
    /** Someone is subscribed to this rendition. */
    demand: boolean;
    /** Camera released / no live source. Never stalled. */
    idle: boolean;
}
/** A positive frame interval, falling back to {@link DEFAULT_INTERVAL}. */
export declare function interval(value: Time.Micro): Time.Micro;
/** Frame interval implied by a catalog framerate, or {@link DEFAULT_INTERVAL}. */
export declare function intervalFromFps(fps: number | undefined): Time.Micro;
/**
 * Hysteresis around the catalog `stalled` bit.
 *
 * Set once lag exceeds a few frame intervals; clear only after a run of on-time
 * frames. Idle or undemanded broadcasts are never stalled.
 */
export declare class Detector {
    #private;
    /** Whether the rendition is currently stalled. */
    get stalled(): boolean;
    /** The catalog value: `true` while stalled, omitted otherwise. */
    flag(): true | undefined;
    /** Feed one sample. Returns whether the catalog flag changed. */
    observe(sample: Sample): boolean;
}
//# sourceMappingURL=stalled.d.ts.map