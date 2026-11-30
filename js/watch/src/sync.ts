import type * as Moq from "@moq/net";
import { Time } from "@moq/net";
import {
	type Dispose,
	Effect,
	type Getter,
	getter,
	type Inputs,
	type Readonlys,
	readonlys,
	Signal,
} from "@moq/signals";
import { JitterBuffer, MIN_DELAY } from "./jitter";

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

const MIN_JITTER = Time.Milli(20);
const FALLBACK_JITTER = Time.Milli(100);

// A track that starts over, after a pause or for another rendition, is sent from its last keyframe on:
// frames up to a keyframe interval old, which "adaptive" would count as that late and buffer for.
const SETTLE = Time.Milli(3000);

// Catch-up. A frame that arrives later than the clock wants it, the first one after a stall, holds the clock back by
// that much instead of being dropped: the gap turns into latency, a debt, which playback then plays off by running
// fast, the faster the more there is. Debt that would take longer than CATCH_MAX to play off is skipped instead, and
// so is one the link never lets shrink.
const ACCRUE_MIN = 60;
const CATCH_TAU = 1500;
const RATE_MIN = 0.02;
/** The fastest playback runs while it plays off latency a stall left behind. */
export const MAX_RATE = 1.25;
const CATCH_MAX = 10_000;
/** The most latency a stall may leave that is played off rather than skipped, in ms. */
export const MAX_DEBT = CATCH_MAX * (MAX_RATE - 1);
const JUMP = MAX_DEBT;
// Debt that hasn't come down by half in this long is debt the link won't let shrink.
const CATCH_PROGRESS = CATCH_MAX;
// "adaptive" learns nothing from what arrives while debt is played off, and for this long after, since the burst that
// follows a stall would read as punctual
const CATCH_QUIET = 1000;
// The rest of a backlog that was skipped arrives late too, and is let go rather than owed.
const JUMP_QUIET = 2000;
// Debt past JUMP is skipped only once this much received media lies ahead of where the skip lands: a publisher that
// fell behind delivers its backlog a little faster than real time, which catch-up plays through rather than skips.
const JUMP_AHEAD = 1000;
const RATE_EVERY = 250;
// Running fast takes from what audio has buffered past its playhead; under this much it plays at speed instead, and
// the debt waits for the audio that hasn't arrived.
const CUSHION = 120;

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
	// The earliest time we've received a frame, relative to its timestamp.
	// This will keep being updated as we catch up to the live playhead then will be relatively static.
	reference: Signal<Time.Milli | undefined>;

	// The resolved delay: the configured number, or in "auto" jitter + max(audio, video).
	delay: Signal<Time.Milli>;

	// The jitter component of `delay` (always numeric).
	// In "auto" mode this is updated automatically from RTT.
	// When the delay is a number, jitter equals that number.
	jitter: Signal<Time.Milli>;

	// The media timestamp of the most recently received frame.
	timestamp: Signal<Time.Milli | undefined>;

	// Derived: true when a lookahead is configured. Buffered playback lets the reference stay
	// anchored so future-dated frames build up, re-anchoring (skipping ahead) only once they
	// would sit further than `maxAge` ahead of the playhead. See `reset()`.
	buffered: Signal<boolean>;

	// Derived: `delay + buffer`, the furthest a held frame may sit ahead of the playhead. Feeds the
	// transport subscription and the container consumer, which bound the same span. Always finite.
	maxAge: Signal<Time.Milli>;

	// Derived: whether the delay is "instant". Read this rather than `in.delay` to react to the mode
	// alone: a numeric or adaptive delay changes often, and resubscribing on each change can be
	// refused by a relay that hasn't closed the previous subscription yet.
	instant: Signal<boolean>;

	// How long a video frame takes from coming due to reaching the screen: the wait for an animation frame, the
	// draw and the compositor's frame. Audio lands that much later to meet it.
	presentation: Signal<Time.Milli>;

	// How fast the clock runs: 1, or above it while it plays off the latency a stall left (see `debt`).
	rate: Signal<number>;

	// Latency a stall left behind, which the clock plays off by running at `rate`, as of the last change of `rate`.
	debt: Signal<Time.Milli>;

	// How many times debt was skipped rather than played off.
	jumps: Signal<number>;

	// How far back a media consumer may hold frames before it skips them: `maxAge` plus the most debt that is ever
	// played off rather than skipped, since the frames a stall held up are the ones played through.
	backlog: Signal<Time.Milli>;
};

export class Sync {
	readonly in: Readonlys<SyncInput>;

	readonly #out: SyncOutput = {
		reference: new Signal<Time.Milli | undefined>(undefined),
		delay: new Signal<Time.Milli>(Time.Milli.zero),
		jitter: new Signal<Time.Milli>(FALLBACK_JITTER),
		timestamp: new Signal<Time.Milli | undefined>(undefined),
		buffered: new Signal<boolean>(false),
		maxAge: new Signal<Time.Milli>(Time.Milli.zero),
		instant: new Signal<boolean>(false),
		presentation: new Signal<Time.Milli>(Time.Milli.zero),
		rate: new Signal<number>(1),
		debt: new Signal<Time.Milli>(Time.Milli.zero),
		jumps: new Signal<number>(0),
		backlog: new Signal<Time.Milli>(Time.Milli.zero),
	};
	readonly out = readonlys(this.#out);

	// The debt as of `#debtAt`; it shrinks at `rate - 1` from then on (see `#debtNow`).
	#debt = 0;
	#debtAt = 0;
	#rate = 1;
	// The debt as it stood when its progress was last checked, and when the last one was played off.
	#checkpoint: { at: number; debt: number } | undefined;
	#paidAt = Number.NEGATIVE_INFINITY;
	#jumpedAt = Number.NEGATIVE_INFINITY;

	// Per-label late-frame tracking: accumulate count and max lateness, flush on recovery.
	#late = new Map<string, { count: number; maxMs: number }>();

	// Minimum RTT seen, used as the baseline for jitter calculation.
	// Avoids inflating jitter due to bufferbloat.
	#minRtt: number | undefined;
	#media = new Signal<{ jitter: Getter<Time.Milli | undefined> }[]>([]);
	#outputs = new Signal<{ latency: Getter<Time.Milli | undefined> }[]>([]);
	#presenters = new Signal<{ latency: Getter<Time.Milli | undefined> }[]>([]);
	#cushions: (() => Time.Milli | undefined)[] = [];

	// "adaptive" only: what arrival has taught, the floor it puts under the delay, and when the
	// settle window after a restart ends.
	#adaptive: JitterBuffer | undefined;
	#target = new Signal<Time.Milli>(Time.Milli(MIN_DELAY));
	#settled = 0;

	#signals = new Effect();

	constructor(props?: Inputs<SyncInput>) {
		this.in = {
			delay: getter(props?.delay ?? ("auto" as Delay)),
			buffer: getter(props?.buffer ?? Time.Milli.zero),
			probe: getter(props?.probe),
		};

		this.#signals.run((effect) => this.#out.instant.set(effect.get(this.in.delay) === "instant"));
		this.#signals.run(this.#runAdaptive.bind(this));
		this.#signals.run(this.#runJitter.bind(this));
		this.#signals.run(this.#runDelay.bind(this));
		this.#signals.run(this.#runMaxAge.bind(this));
		this.#signals.run(this.#runPresentation.bind(this));
		this.#signals.run(this.#runCatchUp.bind(this));
	}

	#runCatchUp(effect: Effect): void {
		// "instant" holds nothing, so it has no clock to hold back; a buffered one plays everything anyway.
		const instant = effect.get(this.#out.instant);
		const buffered = effect.get(this.#out.buffered);
		const maxAge = effect.get(this.#out.maxAge);
		const catching = !instant && !buffered;
		this.#out.backlog.set(catching ? Time.Milli.add(maxAge, Time.Milli(JUMP)) : maxAge);
		if (!catching) {
			this.#setDebt(0, Time.Milli.now());
			return;
		}

		effect.interval(() => {
			const now = Time.Milli.now();
			const debt = this.#debtNow(now);
			if (debt > JUMP && this.#jump(now, JUMP_AHEAD)) return;
			const checkpoint = this.#checkpoint;
			if (checkpoint && now - checkpoint.at > CATCH_PROGRESS) {
				// It isn't coming down while media to skip to piles up: playing fast isn't keeping up with arrival.
				if (debt > checkpoint.debt / 2 && this.#jump(now, JUMP_AHEAD)) return;
				this.#checkpoint = { at: now, debt };
			}
			this.#setDebt(debt, now);
		}, RATE_EVERY);
	}

	#debtNow(now: number): number {
		return Math.max(0, this.#debt - (this.#rate - 1) * (now - this.#debtAt));
	}

	// Sets the debt as of `now` and the rate that plays it off.
	#setDebt(debt: number, now: number): void {
		if (debt < 5) debt = 0;
		// A new stall starts the progress check over.
		if (debt > 0 && (!this.#checkpoint || debt > this.#debtNow(now))) this.#checkpoint = { at: now, debt };
		else if (debt === 0 && this.#checkpoint !== undefined) {
			this.#checkpoint = undefined;
			this.#paidAt = now;
		}
		this.#debt = debt;
		this.#debtAt = now;
		this.#rate = debt > 0 && !this.#thin() ? 1 + Math.min(Math.max(debt / CATCH_TAU, RATE_MIN), MAX_RATE - 1) : 1;
		this.#out.rate.set(this.#rate);
		this.#out.debt.set(Time.Milli(Math.round(debt)));
	}

	#thin(): boolean {
		for (const cushion of this.#cushions) {
			const buffered = cushion();
			if (buffered !== undefined && buffered < CUSHION) return true;
		}
		return false;
	}

	// How far ahead of the clock audio plays: the device's latency, less the picture's own way to the screen.
	#lead(): number {
		let output = 0;
		for (const registered of this.#outputs.peek()) output = Math.max(output, registered.latency.peek() ?? 0);
		return Math.max(0, output - this.#out.presentation.peek());
	}

	// Skips as far as the received media reaches. How far the newest frame trails the fastest arrival is latency no skip
	// takes back, since nothing newer has arrived: a publisher that fell behind makes it up itself, and catch-up plays
	// along. Returns whether the playhead moved at least `ahead`.
	#jump(now: number, ahead = ACCRUE_MIN): boolean {
		const debt = this.#debtNow(now);
		const reference = this.#out.reference.peek();
		const newest = this.#out.timestamp.peek();
		const floor = reference === undefined || newest === undefined ? 0 : Math.max(0, now - reference - newest);
		if (debt - floor < ahead) return false;
		this.#jumpedAt = now;
		this.#checkpoint = undefined;
		this.#setDebt(floor, now);
		this.#out.jumps.update((jumps) => jumps + 1);
		return true;
	}

	// Whether a frame late by `late` ms adds to the debt: not while a track starts over, whose first frames are a
	// keyframe interval old, nor in a hidden tab, whose throttled timers make everything look late.
	#accrues(late: number, now: number, min = ACCRUE_MIN): boolean {
		if (late < min || now < this.#settled || now - this.#jumpedAt < JUMP_QUIET) return false;
		if (typeof document !== "undefined" && document.hidden) return false;
		if (this.in.delay.peek() === "instant" || this.#out.buffered.peek()) return false;
		return true;
	}

	/**
	 * Hold the clock back by the `behind` ms an output has fallen behind it, as a stall's debt, rather than have the
	 * output skip ahead to meet it. Audio that arrives later than its ring needs it, though not late enough to count
	 * on arrival, or that the decoder hands over late, leaves the ring's playhead behind.
	 */
	owe(behind: number): void {
		const now = Time.Milli.now();
		if (!this.#accrues(behind, now, 0)) return;
		this.#setDebt(this.#debtNow(now) + behind, now);
		if (this.#debt > JUMP) this.#jump(now);
	}

	/** Include a decoder's rendition delay in the "auto" playback clock until disposed. */
	register(jitter: Getter<Time.Milli | undefined>): Dispose {
		const registered = { jitter };
		this.#media.update((media) => [...media, registered]);
		return () => this.#media.update((media) => media.filter((candidate) => candidate !== registered));
	}

	/**
	 * Include an output's own latency (an audio device's) in the "auto" and "adaptive" delay until disposed. That
	 * output is expected to play that much ahead of {@link now}, so it lands when the picture does without eating
	 * into the delay that absorbs network jitter.
	 */
	registerOutput(latency: Getter<Time.Milli | undefined>): Dispose {
		const registered = { latency };
		this.#outputs.update((outputs) => [...outputs, registered]);
		return () => this.#outputs.update((outputs) => outputs.filter((candidate) => candidate !== registered));
	}

	/** Hold catch-up while what an output has buffered past its playhead runs low, until disposed. */
	registerCushion(cushion: () => Time.Milli | undefined): Dispose {
		this.#cushions.push(cushion);
		return () => {
			this.#cushions = this.#cushions.filter((candidate) => candidate !== cushion);
		};
	}

	/** Include a renderer's presentation latency in {@link SyncOutput.presentation} until disposed. */
	registerPresentation(latency: Getter<Time.Milli | undefined>): Dispose {
		const registered = { latency };
		this.#presenters.update((presenters) => [...presenters, registered]);
		return () =>
			this.#presenters.update((presenters) => presenters.filter((candidate) => candidate !== registered));
	}

	#runPresentation(effect: Effect): void {
		let latency = Time.Milli.zero;
		for (const registered of effect.get(this.#presenters)) {
			latency = Time.Milli.max(latency, effect.get(registered.latency) ?? Time.Milli.zero);
		}
		this.#out.presentation.set(latency);
	}

	// Derive `buffered` / `maxAge` from the resolved delay and the configured lookahead.
	#runMaxAge(effect: Effect): void {
		const delay = effect.get(this.#out.delay);
		// "instant" holds nothing, so a configured lookahead doesn't apply.
		const buffer = effect.get(this.in.delay) === "instant" ? Time.Milli.zero : effect.get(this.in.buffer);

		this.#out.buffered.set(buffer > 0);
		this.#out.maxAge.set(Time.Milli.add(delay, buffer));
	}

	#runAdaptive(effect: Effect): void {
		if (effect.get(this.in.delay) !== "adaptive") return;

		const jitter = new JitterBuffer();
		this.#adaptive = jitter;
		this.#target.set(Time.Milli(jitter.delay));
		effect.cleanup(() => {
			this.#adaptive = undefined;
		});
	}

	#runJitter(effect: Effect): void {
		const delay = effect.get(this.in.delay);

		if (delay === "instant") {
			// Holds nothing at all.
			this.#minRtt = undefined;
			this.#out.jitter.set(Time.Milli.zero);
			return;
		}

		if (typeof delay === "number") {
			// Fixed mode: the configured delay is the jitter.
			this.#minRtt = undefined;
			this.#out.jitter.set(delay);
			return;
		}

		// "auto" mode: compute jitter from the connection's RTT estimate.
		const rtt = effect.get(this.in.probe)?.rtt;
		if (rtt !== undefined) {
			// Track minimum RTT as baseline, ignoring bufferbloat.
			this.#minRtt = this.#minRtt !== undefined ? Math.min(this.#minRtt, rtt) : rtt;

			// Buffer enough for a retransmit (1 RTT for ACK + retransmit).
			const jitter = Time.Milli(Math.max(MIN_JITTER, this.#minRtt * 1.25));
			this.#out.jitter.set(jitter);
			return;
		}

		// No RTT available: fall back to static default.
		this.#minRtt = undefined;
		this.#out.jitter.set(FALLBACK_JITTER);
	}

	#runDelay(effect: Effect): void {
		const configured = effect.get(this.in.delay);
		if (typeof configured === "number") {
			this.#out.delay.set(configured);
			return;
		}

		const jitter = effect.get(this.#out.jitter);
		let media = Time.Milli.zero;
		for (const registered of effect.get(this.#media)) {
			media = Time.Milli.max(media, effect.get(registered.jitter) ?? Time.Milli.zero);
		}

		let output = Time.Milli.zero;
		for (const registered of effect.get(this.#outputs)) {
			output = Time.Milli.max(output, effect.get(registered.latency) ?? Time.Milli.zero);
		}

		// "auto" includes the rendition's own delay; "instant" holds nothing at all.
		const instant = configured === "instant";
		let delay = instant ? Time.Milli.zero : Time.Milli.add(media, jitter);
		if (configured === "adaptive") delay = Time.Milli.max(delay, effect.get(this.#target));
		if (!instant) delay = Time.Milli.add(delay, output);
		this.#out.delay.set(delay);
	}

	// Fold a newly received frame into the reference. The reference anchors playback to the
	// wall clock; we lower it (skip ahead) only when keeping it would push the lookahead past `maxAge`.
	received(timestamp: Time.Milli, label = ""): void {
		this.#anchor(timestamp, label);
		this.#adapt(timestamp);
	}

	/**
	 * Hold "adaptive" learning for a while: call when a track starts over (after a pause, or for
	 * another rendition), since it is sent from its last keyframe and every frame of that looks late.
	 */
	settle(): void {
		this.#settled = Time.Milli.now() + SETTLE;
	}

	#adapt(timestamp: Time.Milli): void {
		const jitter = this.#adaptive;
		if (!jitter) return;

		const reference = this.#out.reference.peek();
		const now = Time.Milli.now();
		// A hidden tab's throttled main thread makes every frame look late.
		if (reference === undefined || now < this.#settled || (typeof document !== "undefined" && document.hidden))
			return;
		if (this.#rate > 1 || now - this.#paidAt < CATCH_QUIET) return;

		jitter.add(Time.Milli.sub(Time.Milli.sub(now, timestamp), reference), now);
		const lift = jitter.takeLift();
		if (lift) {
			// Every frame of a while arrived at least `lift` behind the reference, so the reference
			// moves that much later, and what was learned comes down with it.
			this.#out.reference.set(Time.Milli.add(reference, Time.Milli(lift)));
			jitter.rebase(lift);
		}
		this.#target.set(Time.Milli(jitter.delay));
	}

	#anchor(timestamp: Time.Milli, label: string): void {
		this.#out.timestamp.update((current) => (current === undefined || timestamp > current ? timestamp : current));
		const now = Time.Milli.now();
		const ref = Time.Milli.sub(now, timestamp);
		const currentRef = this.#out.reference.peek();

		// First frame anchors the reference.
		if (currentRef === undefined) {
			this.#out.reference.set(ref);
			return;
		}

		// Check if `wait()` would not sleep at all.
		// NOTE: We check here instead of in `wait()` so we can identify when frames are received late.
		// Otherwise, chained `wait()` calls would cause a false-positive during CPU starvation.
		const delay = this.#out.delay.peek();
		const debt = this.#debtNow(now);
		let sleep = Time.Milli.add(Time.Milli.sub(currentRef, ref), Time.Milli(delay + debt));
		// Audio plays an output latency ahead of the clock (see `registerOutput`), so it is late that much sooner.
		const lead = label === "audio" ? this.#lead() : 0;
		if (sleep < lead && this.#accrues(lead - sleep, now)) {
			this.#adaptive?.stalled(Time.Milli.sub(ref, currentRef), now);
			this.#setDebt(debt + lead - sleep, now);
			sleep = Time.Milli(lead);
			if (this.#debt > JUMP) this.#jump(now);
		}
		if (sleep < 0) {
			const entry = this.#late.get(label);
			if (entry) {
				entry.count++;
				entry.maxMs = Math.max(entry.maxMs, -sleep);
			} else {
				this.#late.set(label, { count: 1, maxMs: -sleep });
			}
		} else {
			const entry = this.#late.get(label);
			if (entry) {
				const prefix = label ? `sync[${label}]` : "sync";
				const behind = Sync.#formatDuration(entry.maxMs);
				console.debug(`${prefix}: ${entry.count} late frame(s), max ${behind} behind`);
				this.#late.delete(label);
			}
		}

		// Frame isn't earlier than the anchor: it can't add lookahead, so keep the reference.
		if (ref >= currentRef) return;

		// Frame is earlier (more lookahead). `sleep` is how far ahead of the playhead keeping the
		// anchor would put it.
		// Measured without the debt, which is latency being played off, not lookahead. Within budget, the buffer
		// grows instead of skipping ahead.
		const cap = this.#out.maxAge.peek();
		if (Time.Milli.add(Time.Milli.sub(currentRef, ref), delay) <= cap) return;

		// Over the cap: re-anchor down so the resulting lookahead is exactly the cap.
		this.#out.reference.set(Time.Milli.add(ref, Time.Milli.sub(cap, delay)));
	}

	// Re-anchor playback to the next frame received. Call this at an utterance boundary
	// in buffered mode (typically alongside flushing the audio buffer) so the new content
	// plays from its own first frame instead of inheriting the previous reference.
	reset(): void {
		this.#out.reference.set(undefined);
		this.#late.clear();
		this.#setDebt(0, Time.Milli.now());
	}

	// The PTS that should be rendering right now, derived from the reference + buffer.
	// Returns undefined if no frames have been received yet.
	now(): Time.Milli | undefined {
		const reference = this.#out.reference.peek();
		if (reference === undefined) return undefined;
		const now = Time.Milli.now();
		return Time.Milli(now - reference - this.#out.delay.peek() - this.#debtNow(now));
	}

	// Sleep until it's time to render this frame.
	async wait(timestamp: Time.Milli): Promise<void> {
		// A zero delay still sleeps: the sleep comes from the reference, which holds an early frame
		// until its timestamp comes up. "instant" is the only thing that skips the wait itself.
		if (this.in.delay.peek() === "instant") return;

		const reference = this.#out.reference.peek();
		if (reference === undefined) {
			throw new Error("reference not set; call received() first");
		}

		for (;;) {
			// Switching to "instant" wakes the sleep below, so frames parked here leave.
			if (this.in.delay.peek() === "instant") return;

			// Sleep until it's time to decode the next frame.
			// NOTE: This function runs in parallel for each frame.
			const now = Time.Milli.now();
			const ref = Time.Milli.sub(now, timestamp);

			const currentRef = this.#out.reference.peek();
			if (currentRef === undefined) return;

			// The clock runs at `rate`, so media time comes due that much sooner.
			const ahead = Time.Milli.sub(currentRef, ref) + this.#out.delay.peek() + this.#debtNow(now);
			const sleep = ahead / this.#rate;
			if (sleep <= 0) return;

			// Skip setTimeout for small sleeps; the timer resolution (~4ms) would overshoot.
			if (sleep < 5) return;

			if (await this.#sleep(sleep)) return;
		}
	}

	// Sleeps for `ms`, or returns false early once anything the sleep was computed from changes.
	// Releases every listener either way: frames sleep once each, so a listener left on a signal
	// that never changes would pile up for the life of the player.
	#sleep(ms: number): Promise<boolean> {
		return new Promise((resolve) => {
			const wake = (ok: boolean) => {
				clearTimeout(timer);
				for (const dispose of disposes) dispose();
				resolve(ok);
			};
			const timer = setTimeout(() => wake(true), ms);
			const disposes = [
				this.in.delay.changed(() => wake(false)),
				this.#out.delay.changed(() => wake(false)),
				this.#out.reference.changed(() => wake(false)),
				this.#out.rate.changed(() => wake(false)),
			];
		});
	}

	static #formatDuration(ms: number): string {
		ms = Math.round(ms);
		if (ms < 1000) return `${ms}ms`;
		const s = ms / 1000;
		if (s < 60) return `${Math.round(s * 10) / 10}s`;
		const m = s / 60;
		return `${Math.round(m * 10) / 10}m`;
	}

	close() {
		this.#signals.close();
	}
}
