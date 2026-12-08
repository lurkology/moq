// Sizes the MoQ playback delay the way libwebrtc's NetEq sizes its jitter buffer: a histogram of how late media
// arrives, forgotten exponentially and read at a high quantile, so one spike is ignored and a repeating one is
// covered. NetEq feeds it every packet; this feeds it the worst arrival of each second, or the one late keyframe
// every few seconds would never reach the quantile among hundreds of punctual audio frames.
//
// NetEq moves to a new target by stretching audio, and `Sync` does too, slowing into a rise and playing a fall off
// like a stall's debt, though only where the sound hides it, so the delay still moves in steps, up at once and down
// only after the target has stayed lower for a while.
//
// Past a second the trade turns: that much latency costs more than one skip, so the histogram forgets in seconds
// rather than a minute and the hold is short, and a delay that a few punctual seconds say is too high comes down.
//
// A delay that has to go straight back up doubles the hold, so a connection that spikes every so often isn't sent
// through a gap and a skip each time.

/** The lowest delay `"adaptive"` plays at, in ms. */
export const MIN_DELAY = 300;

const BUCKET = 20;
const BUCKETS = 200;
const MAX_DELAY = BUCKET * BUCKETS;
const WINDOW = 1000;
const FORGET = 0.98;
const QUANTILE = 0.97;
const STEP = 50;
const HOLD = 30_000;
const HOLD_MAX = 240_000;
const FAST_ABOVE = 1000;
const FAST_FORGET = 0.85;
const FAST_HOLD = 5000;
const STALL = 500;
// A stall within this long of the last is taken for a link that stalls, which costs less to cover than to freeze for
// every time: from the second on, it is learned like any late window.
const RECUR = 60_000;
// a climb back this soon after coming down is taken for the same trouble, which the fall itself can bring back: the
// frames that follow it read as late against the lower delay
const RELAPSE = 60_000;
// Lateness is measured from the fastest arrival ever, which one burst of early frames (an encoder flushing at
// the end of a file, a group replayed at the start) or a path that got slower leaves behind for good. Video
// plays that far ahead of arrival and audio, which plays at the ring's depth behind arrival, doesn't, so the
// two drift apart by it. A floor this long and this high is taken back out.
const FLOOR_WINDOW = 10_000;
// the sawtooth of a 29.97 fps source on a 30 fps grid sits under this
const FLOOR_SLACK = 80;

/** Learns how late frames arrive and the playback delay that covers it. See {@link Sync}'s `"adaptive"` delay. */
export class JitterBuffer {
	#histogram = new Float64Array(BUCKETS);
	#peak = 0;
	#windowEnd: number | undefined;
	#lowSince: number | undefined;
	#delay = MIN_DELAY;
	#fastHold = FAST_HOLD;
	#hold = HOLD;
	#cameDown: number | undefined;
	#fellAt: number | undefined;
	#floor = Infinity;
	#floorEnd: number | undefined;
	#lift = 0;
	#stalls: number[] = [];

	constructor() {
		this.#histogram[0] = 1;
	}

	get delay() {
		return this.#delay;
	}

	// How far every frame of the last FLOOR_WINDOW arrived behind the reference, once, when that is worth
	// moving the reference for; then the caller moves it and calls rebase().
	takeLift() {
		const lift = this.#lift;
		this.#lift = 0;

		return lift;
	}

	// The reference moved `by` later: lateness, what was learned of it and the delay all come down with it, so
	// video keeps its schedule and audio catches up to it.
	rebase(by: number) {
		const shift = Math.floor(by / BUCKET);
		for (let i = 0; i < BUCKETS; i++) {
			const mass = this.#histogram[i];
			this.#histogram[i] = 0;
			this.#histogram[Math.max(0, i - shift)] += mass;
		}
		this.#peak = Math.max(0, this.#peak - by);
		this.#floor = Infinity;
		this.#floorEnd = undefined;
		this.#lowSince = undefined;
		this.#delay = Math.max(MIN_DELAY, Math.ceil((this.#delay - by) / STEP) * STEP);
	}

	// A frame `late` ms behind the fastest one so far that `Sync` took for a stall.
	stalled(late: number, now: number) {
		this.#stalls = this.#stalls.filter((at) => now - at < RECUR);
		this.#stalls.push(now);
		if (this.#stalls.length < 2 || late >= MAX_DELAY) return;
		// `add` isn't called while a stall's latency is played off, and on a link that keeps falling behind that
		// never ends, so the windows are closed from here too.
		this.#roll(now);
		this.#peak = Math.max(this.#peak, late);
	}

	// The delay played at fell `by` ms short of what playback needed after a frame arrived, taken like a stall of that
	// much past the lateness it covers.
	short(by: number, now: number) {
		this.stalled(this.#delay - 2 * BUCKET + by, now);
	}

	// `late` is how many ms a frame arrived behind the fastest one so far. Returns the delay to play at.
	add(late: number, now: number) {
		this.#floor = Math.min(this.#floor, late);
		if (this.#floorEnd === undefined) this.#floorEnd = now + FLOOR_WINDOW;
		else if (now >= this.#floorEnd) {
			if (this.#floor >= FLOOR_SLACK) this.#lift = this.#floor;
			this.#floor = Infinity;
			this.#floorEnd = now + FLOOR_WINDOW;
		}
		// a frame this late is a stall, which `Sync` turns into latency it plays off rather than a delay kept for good,
		// unless the delay already covers it: then it is what keeps the delay there
		if (late >= Math.max(STALL, this.#delay)) return this.#delay;
		this.#roll(now);
		this.#peak = Math.max(this.#peak, late);

		return this.#delay;
	}

	#roll(now: number) {
		if (this.#windowEnd === undefined) this.#windowEnd = now + WINDOW;
		else if (now >= this.#windowEnd) {
			this.#commit(now);
			this.#peak = 0;
			this.#windowEnd = now + WINDOW;
		}
	}

	#commit(now: number) {
		const fast = this.#delay > FAST_ABOVE;
		const forget = fast ? FAST_FORGET : FORGET;
		for (let i = 0; i < BUCKETS; i++) this.#histogram[i] *= forget;
		this.#histogram[Math.floor(Math.max(0, this.#peak) / BUCKET)] += 1 - forget;

		let bucket = 0;
		for (let sum = this.#histogram[0]; sum < QUANTILE && bucket < BUCKETS - 1; ) sum += this.#histogram[++bucket];
		// the bucket's upper edge and one more, since a sample is the arrival and decoding comes after it
		const target = (bucket + 2) * BUCKET;
		const want = Math.min(MAX_DELAY, Math.max(MIN_DELAY, Math.ceil(target / STEP) * STEP));

		if (this.#cameDown !== undefined && now - this.#cameDown >= RELAPSE) {
			this.#cameDown = undefined;
			if (!fast) this.#fastHold = FAST_HOLD;
		}
		if (this.#fellAt !== undefined && now - this.#fellAt >= RELAPSE) {
			this.#fellAt = undefined;
			this.#hold = HOLD;
		}
		if (want >= this.#delay) {
			if (want > FAST_ABOVE && !fast && this.#cameDown !== undefined)
				this.#fastHold = Math.min(this.#fastHold * 2, HOLD);
			if (want > this.#delay && this.#fellAt !== undefined) {
				this.#hold = Math.min(this.#hold * 2, HOLD_MAX);
				this.#fellAt = undefined;
			}
			this.#delay = want;
			this.#lowSince = undefined;
			return;
		}
		this.#lowSince ??= now;
		if (now - this.#lowSince >= (fast ? this.#fastHold : this.#hold)) {
			if (fast) this.#cameDown = now;
			this.#fellAt = now;
			this.#delay = want;
			this.#lowSince = undefined;
		}
	}
}
