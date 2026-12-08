import type * as Moq from "@moq/net";
import { Time } from "@moq/net";
import { type Dispose, type Getter, type Inputs, type Readonlys, Signal } from "@moq/signals";
/**
 * How far playback trails the live edge.
 *
 * `"auto"` (the default) sizes the jitter buffer from the connection RTT and rendition jitter.
 * `"adaptive"` is `"auto"` with a floor learned from how late frames actually arrive, modeled on
 * libwebrtc's NetEq (see {@link JitterBuffer}): it rises at once and comes down slowly, since every
 * change of the delay is heard.
 * A `Time.Milli` fixes the total delay at that number, ignoring rendition delay and jitter.
 *
 * `"instant"` drops the buffer and the pacing together: nothing is held, and {@link Sync.wait}
 * returns without sleeping, so a frame presents as soon as it exists. It also overrides
 * {@link SyncInput.buffer}, since holding a lookahead would contradict holding nothing. Audio is
 * the owner's business: a ring with no depth underruns, so whoever wants this mode is expected to
 * turn audio off.
 */
export type Delay = "instant" | "auto" | "adaptive" | Time.Milli;
/** The fastest playback runs while it plays off latency a stall left behind. */
export declare const MAX_RATE = 1.25;
/** The most latency a stall may leave that is played off rather than skipped, in ms. */
export declare const MAX_DEBT: number;
export declare const NUDGE = 120;
export type SyncInput = {
    /** How far playback trails the live edge. See {@link Delay}. */
    delay: Getter<Delay>;
    /**
     * Future-dated media held beyond the live edge before playback skips ahead (default: zero).
     *
     * Zero minimizes latency, the live default: playback re-anchors as soon as anything arrives
     * early. A larger value lets faster-than-real-time frames (a TTS response with future
     * timestamps) build up instead of being skipped. Always finite, so worst case the audio ring
     * drops its oldest samples rather than exhausting memory.
     */
    buffer: Getter<Time.Milli>;
    /**
     * The connection's PROBE estimates, whose RTT drives "auto" jitter. Usually wired
     * from a `Connection`'s `probe`.
     */
    probe: Getter<Moq.Connection.Probe | undefined>;
};
type SyncOutput = {
    reference: Signal<Time.Milli | undefined>;
    delay: Signal<Time.Milli>;
    jitter: Signal<Time.Milli>;
    timestamp: Signal<Time.Milli | undefined>;
    buffered: Signal<boolean>;
    maxAge: Signal<Time.Milli>;
    instant: Signal<boolean>;
    presentation: Signal<Time.Milli>;
    rate: Signal<number>;
    debt: Signal<Time.Milli>;
    jumps: Signal<number>;
    backlog: Signal<Time.Milli>;
    patience: Signal<Time.Milli>;
};
export declare class Sync {
    #private;
    readonly in: Readonlys<SyncInput>;
    readonly out: Readonlys<SyncOutput>;
    constructor(props?: Inputs<SyncInput>);
    /**
     * Report how many ms audio actually played off the debt since the last report, or undefined to start counting
     * over. Audio played fast or slow only stretches where the sound hides it, so it manages less than it is asked;
     * the clock keeps to what it did, which keeps the picture with it.
     */
    pay(paid: number | undefined): void;
    /**
     * Hold the clock back by the `behind` ms an output has fallen behind it, as a stall's debt, rather than have the
     * output skip ahead to meet it. Audio that arrives later than its ring needs it, though not late enough to count
     * on arrival, or that the decoder hands over late, leaves the ring's playhead behind.
     */
    owe(behind: number): boolean;
    /**
     * Sound the link was too late with was skipped, `gap` ms of it: the delay fell that short, which "adaptive" learns
     * like a stall. Nothing is owed for it, since what was skipped is not played.
     */
    missed(gap: number): void;
    /**
     * Bring the clock forward by the `ahead` ms an output has got ahead of it, which the output then makes up by
     * playing slow, rather than have it hold in silence until the clock arrives. Returns whether it did: not past
     * the most a delay that rose is grown into (see `#grow`), nor, but for a small stray, where a rise isn't grown into.
     */
    lead(ahead: number): boolean;
    /** Include a decoder's rendition delay in the "auto" playback clock until disposed. */
    register(jitter: Getter<Time.Milli | undefined>): Dispose;
    /**
     * Include an output's own latency (an audio device's) in the "auto" and "adaptive" delay until disposed. That
     * output is expected to play that much ahead of {@link now}, so it lands when the picture does without eating
     * into the delay that absorbs network jitter.
     */
    registerOutput(latency: Getter<Time.Milli | undefined>): Dispose;
    /** Hold catch-up while what an output has buffered past its playhead runs low, until disposed. */
    registerCushion(cushion: () => Time.Milli | undefined): Dispose;
    /** Include a renderer's presentation latency in {@link SyncOutput.presentation} until disposed. */
    registerPresentation(latency: Getter<Time.Milli | undefined>): Dispose;
    received(timestamp: Time.Milli, label?: string): void;
    /**
     * Hold "adaptive" learning for a while: call when a track starts over (after a pause, or for
     * another rendition), since it is sent from its last keyframe and every frame of that looks late.
     */
    settle(): void;
    reset(): void;
    /**
     * The PTS that should be rendering right now: where the audio output is, as it reports, while one plays (see
     * {@link registerMaster}), and otherwise {@link goal}. Returns undefined if no frames have been received yet.
     */
    now(): Time.Milli | undefined;
    /**
     * The PTS playback aims to be rendering right now, from the reference, the delay and the debt: where the delay puts
     * it, which the audio output is steered toward. Returns undefined if no frames have been received yet.
     */
    goal(): Time.Milli | undefined;
    /**
     * The goal `ms` of wall time from now: it runs at the clock's own rate, which may be short of the speed audio is
     * asked to play at (see `rate`).
     */
    goalIn(ms: number): Time.Milli | undefined;
    /** How fast the clock runs: as much of the asked speed as audio has managed lately. */
    get clockRate(): number;
    /**
     * Make `position` the clock everything else presents by, until disposed: the PTS an output is playing right now, as
     * its device reports, or undefined while it isn't. Audio is the master, as in libwebrtc: a picture or caption keeps
     * to what is heard rather than to a target the audio only steers toward, so the output never has to be corrected
     * in a way that's heard to hold lip sync.
     */
    registerMaster(position: () => Time.Milli | undefined): Dispose;
    wait(timestamp: Time.Milli): Promise<void>;
    close(): void;
}
export {};
//# sourceMappingURL=sync.d.ts.map