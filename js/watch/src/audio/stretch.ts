// Plays a live ring faster or slower without moving its pitch, for the catch-up after a stall (see `Sync`), which
// runs far past what `Slew` can resample unheard. WSOLA: the output is Hann frames half a frame apart, each taken
// from near where the speed puts it in the input, at the offset whose start best continues the frame before.
// Periodic Hann frames at half overlap sum to one, so a frame taken at offset zero reproduces the input exactly,
// which is how a stretch starts and ends without a seam.
//
// Like NetEq's accelerate, it doesn't take the same amount from every frame: a frame that continues the last one
// closely (a held note, a vowel) hides a skip, a pause hides a large one, and a transient or dense mix hides none, so
// how far each frame moves on follows how well it matched and how loud it is. A speed is a target the stretch only
// meets on average, and the ring reports what it actually took (see `Sync.pay`).

/** Speeds this far from unity are stretched; closer ones are left to `Slew`. */
export const STRETCH_ABOVE = 0.01;

const FRAME = 0.02;
const SEARCH = 0.005;
// The search compares every DECIMATE-th sample, at every DECIMATE/2-th offset.
const DECIMATE = 4;
// Below MATCH_LOW a frame plays at speed; from MATCH_HIGH on it moves at the whole speed asked. NetEq stretches only
// past 0.9.
const MATCH_LOW = 0.5;
const MATCH_HIGH = 0.9;
// A frame this far below the running level, or below SILENCE outright (mean square, -60 dBFS), is a pause, through
// which the speed's offset from unity is taken QUIET_GAIN times over, within QUIET_MIN and QUIET_MAX.
const QUIET = 0.02;
const SILENCE = 1e-6;
const QUIET_GAIN = 4;
const QUIET_MIN = 0.5;
const QUIET_MAX = 2;
// The level follows the music down through a pause too, only slower, so a quieter passage isn't taken for one.
const LEVEL_SMOOTHING = 0.02;
const LEVEL_SMOOTHING_QUIET = 0.002;

/** Reads a live ring's samples at its playhead's offset `i` (negative reaches back). */
export type Source = (channel: number, i: number) => number;

export class Stretch {
	readonly channels: number;

	readonly #size: number;
	readonly #hop: number;
	readonly #search: number;
	readonly #window: Float32Array;

	// Output made and not yet played, and the falling half of the last frame, which the next one is laid over.
	readonly #fifo: Float32Array[];
	#fifoLength = 0;
	readonly #tail: Float32Array[];
	// What follows the last frame in the input, downmixed: the next frame is the one that best continues it.
	readonly #natural: Float32Array;
	#naturalEnergy = 0;
	// The running mean square of what's been played, to tell a pause by.
	#level: number | undefined;
	// Where the next frame goes, in input samples past the playhead, and whether a stretch is under way.
	#position = 0;
	#engaged = false;
	// The last frame was taken at offset zero a whole hop on: the output is the input again.
	#aligned = false;
	// The input ran out under the stretch, whose last frame faded out instead: nothing follows it.
	#dry = false;
	// Where in the input each hop waiting in the fifo was taken from, and how much of the first has played: what is
	// being heard, which runs behind what the stretch has read.
	#chunks: number[] = [];
	#chunkHead = 0;

	constructor(channels: number, rate: number) {
		this.channels = channels;
		this.#size = 2 * Math.round((FRAME * rate) / 2);
		this.#hop = this.#size / 2;
		this.#search = Math.round(SEARCH * rate);
		this.#window = new Float32Array(this.#size);
		for (let i = 0; i < this.#size; i++) this.#window[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / this.#size);
		this.#fifo = Array.from({ length: channels }, () => new Float32Array(this.#size * 2));
		this.#tail = Array.from({ length: channels }, () => new Float32Array(this.#hop));
		this.#natural = new Float32Array(Math.ceil(this.#hop / DECIMATE));
	}

	/** Whether a stretch is under way: its output has to play out before the ring is read directly again. */
	get engaged(): boolean {
		return this.#engaged;
	}

	/** The input a call may read past the playhead, beyond what it consumes. */
	get lookahead(): number {
		return this.#size + this.#search;
	}

	/** Where in the input, in samples past the playhead, the next sample out of the stretch comes from. */
	get next(): number {
		return this.#chunks.length ? this.#chunks[0] + this.#chunkHead : this.#position;
	}

	/**
	 * Copy up to `n` of the samples it would play next into `into` without playing them, and return how many: what
	 * a fade out goes on with when the ring cuts the stretch short.
	 */
	peek(into: Float32Array[], n: number): number {
		const fromFifo = Math.min(n, this.#fifoLength);
		const fromTail = Math.min(n - fromFifo, this.#hop);
		for (let channel = 0; channel < this.channels; channel++) {
			into[channel].set(this.#fifo[channel].subarray(0, fromFifo));
			into[channel].set(this.#tail[channel].subarray(0, fromTail), fromFifo);
		}
		return fromFifo + fromTail;
	}

	/** Drop the stretch, as when something else moved the playhead. */
	reset(): void {
		this.#engaged = false;
		this.#aligned = false;
		this.#dry = false;
		this.#fifoLength = 0;
		this.#position = 0;
		this.#chunks = [];
		this.#chunkHead = 0;
	}

	/**
	 * Fill `output` with the input played at `speed`, and return how many input samples that consumed and how many
	 * output samples it filled, or undefined when it isn't under way and won't start: at unity, or with too little input
	 * past the playhead (`available`) to. Once `speed` is back inside `STRETCH_ABOVE`, or the input runs short, it winds
	 * the stretch down and then copies the input through, with `engaged` false once it has; input that runs out
	 * altogether fades the last frame out, and leaves the rest of the output unfilled.
	 */
	process(
		output: Float32Array[],
		speed: number,
		read: Source,
		available: number,
	): { consumed: number; filled: number } | undefined {
		const frames = output[0].length;
		const winding = Math.abs(speed - 1) <= STRETCH_ABOVE;
		if (!this.#engaged) {
			if (winding || this.lookahead > available) return undefined;
			this.#engage(read);
		}

		while (this.#fifoLength < frames && !this.#aligned) {
			const start = Math.round(this.#position);
			if (!winding && start + this.lookahead <= available) {
				const match = this.#seek(read, start);
				const loudness = this.#naturalEnergy / (this.#natural.length * this.channels * this.channels);
				this.#emit(read, start + match.offset);
				this.#position += this.#hop * this.#pace(speed, match.score, loudness);
				continue;
			}
			// Winding down, asked to or for want of input: a frame at offset zero on a whole sample, after which the
			// output is the input again, from the next frame's start on.
			if (start + this.#size <= available) {
				this.#emit(read, start);
			} else {
				// Too little for a whole frame: the next hop over the tail without one, or the tail fading out alone.
				const last = start + this.#hop <= available;
				this.#close(read, start, last);
				this.#dry = !last;
			}
			this.#position = start + this.#hop;
			this.#aligned = true;
		}

		const fromFifo = Math.min(frames, this.#fifoLength);
		for (let channel = 0; channel < this.channels; channel++) {
			const fifo = this.#fifo[channel];
			output[channel].set(fifo.subarray(0, fromFifo));
			fifo.copyWithin(0, fromFifo, this.#fifoLength);
		}
		this.#fifoLength -= fromFifo;
		this.#played(fromFifo);

		let consumed = Math.floor(this.#position);
		if (fromFifo < frames) {
			// Unwound mid-quantum: the rest is copied straight from where the next frame would have started, as far as
			// the input goes.
			const direct = this.#dry ? 0 : Math.max(0, Math.min(frames - fromFifo, available - consumed));
			for (let channel = 0; channel < this.channels; channel++) {
				for (let i = 0; i < direct; i++) output[channel][fromFifo + i] = read(channel, consumed + i);
			}
			if (this.#dry) consumed -= this.#hop;
			consumed += direct;
			this.reset();
			return { consumed, filled: fromFifo + direct };
		}

		this.#position -= consumed;
		for (let i = 0; i < this.#chunks.length; i++) this.#chunks[i] -= consumed;
		return { consumed, filled: frames };
	}

	// Count `played` samples out of the fifo against the hops they came from.
	#played(played: number): void {
		while (played > 0 && this.#chunks.length) {
			const take = Math.min(played, this.#hop - this.#chunkHead);
			this.#chunkHead += take;
			played -= take;
			if (this.#chunkHead === this.#hop) {
				this.#chunks.shift();
				this.#chunkHead = 0;
			}
		}
	}

	// The last hop before the input runs out: the input from `at` laid over the tail when `next` is there, or the tail
	// fading out alone when it isn't. No tail follows it.
	#close(read: Source, at: number, next: boolean): void {
		const hop = this.#hop;
		for (let channel = 0; channel < this.channels; channel++) {
			const fifo = this.#fifo[channel];
			const tail = this.#tail[channel];
			for (let i = 0; i < hop; i++)
				fifo[this.#fifoLength + i] = tail[i] + (next ? read(channel, at + i) * this.#window[i] : 0);
			tail.fill(0);
		}
		this.#fifoLength += hop;
		this.#chunks.push(at);
	}

	// Start as if the frame before had been taken a hop back at offset zero, which lays the first one seamlessly over
	// what was just played.
	#engage(read: Source): void {
		this.#engaged = true;
		this.#aligned = false;
		this.#dry = false;
		this.#fifoLength = 0;
		this.#position = 0;
		this.#chunks = [];
		this.#chunkHead = 0;
		for (let channel = 0; channel < this.channels; channel++) {
			const tail = this.#tail[channel];
			for (let i = 0; i < this.#hop; i++) tail[i] = read(channel, i) * this.#window[this.#hop + i];
		}
		this.#follow(read, 0);
	}

	// How far, as a share of a hop at unity, the frame after one that matched by `score` moves the input on, for a
	// stretch toward `speed` through audio of mean square `loudness`.
	#pace(speed: number, score: number, loudness: number): number {
		const level = this.#level ?? loudness;
		const quiet = loudness < SILENCE || loudness < QUIET * level;
		this.#level = level + (quiet ? LEVEL_SMOOTHING_QUIET : LEVEL_SMOOTHING) * (loudness - level);
		if (quiet) return Math.min(QUIET_MAX, Math.max(QUIET_MIN, 1 + (speed - 1) * QUIET_GAIN));
		const weight = Math.min(1, Math.max(0, (score - MATCH_LOW) / (MATCH_HIGH - MATCH_LOW)));
		return 1 + (speed - 1) * weight;
	}

	// The offset from `start` whose frame best continues the last, by normalized cross-correlation, and that
	// correlation.
	#seek(read: Source, start: number): { offset: number; score: number } {
		let best = 0;
		let score = Number.NEGATIVE_INFINITY;
		const step = DECIMATE / 2;
		for (let offset = -this.#search; offset <= this.#search; offset += step) {
			let dot = 0;
			let energy = 1e-9;
			for (let j = 0; j < this.#natural.length; j++) {
				const v = this.#mono(read, start + offset + j * DECIMATE);
				dot += v * this.#natural[j];
				energy += v * v;
			}
			const candidate = dot / Math.sqrt(energy);
			if (candidate > score) {
				score = candidate;
				best = offset;
			}
		}
		// Over the energy of what it continues too, the score is a correlation coefficient.
		return { offset: best, score: score / Math.sqrt(this.#naturalEnergy + 1e-9) };
	}

	// Lay the frame at `at` over the last one's tail: the overlap is the next hop of output.
	#emit(read: Source, at: number): void {
		const hop = this.#hop;
		for (let channel = 0; channel < this.channels; channel++) {
			const fifo = this.#fifo[channel];
			const tail = this.#tail[channel];
			for (let i = 0; i < hop; i++) {
				fifo[this.#fifoLength + i] = tail[i] + read(channel, at + i) * this.#window[i];
				tail[i] = read(channel, at + hop + i) * this.#window[hop + i];
			}
		}
		this.#fifoLength += hop;
		this.#chunks.push(at);
		this.#follow(read, at + hop);
	}

	#follow(read: Source, from: number): void {
		let energy = 0;
		for (let j = 0; j < this.#natural.length; j++) {
			const v = this.#mono(read, from + j * DECIMATE);
			this.#natural[j] = v;
			energy += v * v;
		}
		this.#naturalEnergy = energy;
	}

	#mono(read: Source, i: number): number {
		let sum = 0;
		for (let channel = 0; channel < this.channels; channel++) sum += read(channel, i);
		return sum;
	}
}
