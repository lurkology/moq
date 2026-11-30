// A live ring's playhead drifts from the clock: the output device runs at its own rate, and the latencies the
// clock aims by step. A skip or a hold brings it back at once and is heard as a click, so while the error is small
// the ring plays a little fast or slow instead. 0.3% is five cents, below what a held tone gives away, and still
// takes up the drift of any real device clock many times over.
const SLEW = 0.003;
// The error is read off a playhead that moves a device buffer at a time, so it scatters by several milliseconds
// from one alignment to the next and is smoothed before it starts or stops a slew.
const SMOOTHING = 0.25;
const START = 0.006;
const STOP = 0.001;

/** Turns the alignment errors of a live ring into the speed its reader plays at. */
export class Slew {
	readonly #rate: number;
	#error: number | undefined;
	#speed = 1;

	constructor(rate: number) {
		this.#rate = rate;
	}

	/** Folds in an error in samples, the clock's position less the playhead's, and returns the speed to read at. */
	update(error: number): number {
		this.#error = this.#error === undefined ? error : this.#error + SMOOTHING * (error - this.#error);
		const seconds = this.#error / this.#rate;
		if (Math.abs(seconds) > START) this.#speed = 1 + Math.sign(seconds) * SLEW;
		else if (Math.abs(seconds) < STOP || Math.sign(seconds) !== Math.sign(this.#speed - 1)) this.#speed = 1;
		return this.#speed;
	}

	reset(): void {
		this.#error = undefined;
		this.#speed = 1;
	}
}

// Audio that stops or starts mid-waveform clicks, so a reader that runs dry fades out what it had, and the first
// samples after silence fade in, over this many ms.
const EDGE = 0.002;

/**
 * Fades the edges of a quantum a live reader filled `count` samples of: in from the start when the one before was
 * silent, and out at the end when it ran dry partway. Returns whether this one ends in silence.
 */
export function edges(output: Float32Array[], count: number, rate: number, silent: boolean): boolean {
	const frames = output[0].length;
	if (count <= 0) return true;
	const ramp = Math.max(1, Math.round(EDGE * rate));
	for (const channel of output) {
		if (silent) for (let i = 0; i < Math.min(ramp, count); i++) channel[i] *= (i + 1) / (ramp + 1);
		if (count < frames) {
			const from = Math.max(0, count - ramp);
			for (let i = from; i < count; i++) channel[i] *= (count - i) / (count - from + 1);
		}
	}
	return count < frames;
}

/** The speed in parts per million, as the shared ring keeps it. */
export function speedPpm(speed: number): number {
	return Math.round((speed - 1) * 1_000_000);
}

/**
 * How one render quantum of `frames` reads from a playhead `phase` samples past its integer position at `speed`:
 * the step between the samples it reads and how many whole samples it consumes. Back at unity speed the step
 * lands the playhead on a whole sample, after which reads are exact copies again.
 */
export function plan(phase: number, speed: number, frames: number): { step: number; consumed: number; phase: number } {
	if (speed === 1) {
		const consumed = Math.round(phase + frames);
		return { step: (consumed - phase) / frames, consumed, phase: 0 };
	}
	const end = phase + frames * speed;
	const consumed = Math.floor(end);
	return { step: speed, consumed, phase: end - consumed };
}

/**
 * Fills `out` with `src` read from `phase` samples past `read`, `step` apart, through a Catmull-Rom spline, which
 * keeps the highs a linear blend would dull. `slot` maps a ring position to its index. It reads one sample before
 * `read` and up to two past the samples `plan` consumes, so a reader needs `consumed + 3` buffered.
 */
export function resample(
	src: Float32Array,
	slot: (position: number) => number,
	read: number,
	phase: number,
	step: number,
	out: Float32Array,
): void {
	for (let i = 0; i < out.length; i++) {
		const position = phase + i * step;
		const whole = Math.floor(position);
		const t = position - whole;
		const at = read + whole;
		const p0 = src[slot(at - 1)];
		const p1 = src[slot(at)];
		const p2 = src[slot(at + 1)];
		const p3 = src[slot(at + 2)];
		out[i] = p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
	}
}
