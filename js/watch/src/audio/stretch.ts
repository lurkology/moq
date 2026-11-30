// Plays a live ring faster or slower without moving its pitch, for the catch-up after a stall (see `Sync`), which
// runs far past what `Slew` can resample unheard. WSOLA: the output is Hann frames half a frame apart, each taken
// from near where the speed puts it in the input, at the offset whose start best continues the frame before.
// Periodic Hann frames at half overlap sum to one, so a frame taken at offset zero reproduces the input exactly,
// which is how a stretch starts and ends without a seam.

/** Speeds this far from unity are stretched; closer ones are left to `Slew`. */
export const STRETCH_ABOVE = 0.01;

const FRAME = 0.02;
const SEARCH = 0.005;
// The search compares every DECIMATE-th sample, at every DECIMATE/2-th offset.
const DECIMATE = 4;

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
	// Where the next frame goes, in input samples past the playhead, and whether a stretch is under way.
	#position = 0;
	#engaged = false;
	// The last frame was taken at offset zero a whole hop on: the output is the input again.
	#aligned = false;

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

	/** Drop the stretch, as when something else moved the playhead. */
	reset(): void {
		this.#engaged = false;
		this.#aligned = false;
		this.#fifoLength = 0;
		this.#position = 0;
	}

	/**
	 * Fill `output` with the input played at `speed`, and return how many input samples that consumed, or undefined
	 * when `available` input past the playhead isn't enough to make it. Once `speed` is back inside `STRETCH_ABOVE`, it
	 * winds the stretch down and then copies the input through, with `engaged` false once it has.
	 */
	process(output: Float32Array[], speed: number, read: Source, available: number): number | undefined {
		const frames = output[0].length;
		const winding = Math.abs(speed - 1) <= STRETCH_ABOVE;
		if (!this.#engaged) {
			if (winding) return undefined;
			this.#engage(read);
		}

		while (this.#fifoLength < frames) {
			// Unwound: what's left is the input itself, from the next frame's start on.
			if (winding && this.#aligned) break;
			const start = Math.round(this.#position);
			if (start + this.lookahead > available) return undefined;
			const offset = winding ? 0 : this.#seek(read, start);
			this.#emit(read, start + offset);
			this.#aligned = winding && offset === 0 && Number.isInteger(this.#position);
			this.#position += winding ? this.#hop : this.#hop * speed;
			if (winding) this.#position = Math.round(this.#position);
		}

		const fromFifo = Math.min(frames, this.#fifoLength);
		for (let channel = 0; channel < this.channels; channel++) {
			const fifo = this.#fifo[channel];
			output[channel].set(fifo.subarray(0, fromFifo));
			fifo.copyWithin(0, fromFifo, this.#fifoLength);
		}
		this.#fifoLength -= fromFifo;

		let consumed = Math.floor(this.#position);
		if (fromFifo < frames) {
			// Unwound mid-quantum: the rest is copied straight from where the next frame would have started.
			const direct = frames - fromFifo;
			if (consumed + direct > available) return undefined;
			for (let channel = 0; channel < this.channels; channel++) {
				for (let i = 0; i < direct; i++) output[channel][fromFifo + i] = read(channel, consumed + i);
			}
			consumed += direct;
			this.reset();
			return consumed;
		}

		this.#position -= consumed;
		return consumed;
	}

	// Start as if the frame before had been taken a hop back at offset zero, which lays the first one seamlessly over
	// what was just played.
	#engage(read: Source): void {
		this.#engaged = true;
		this.#aligned = false;
		this.#fifoLength = 0;
		this.#position = 0;
		for (let channel = 0; channel < this.channels; channel++) {
			const tail = this.#tail[channel];
			for (let i = 0; i < this.#hop; i++) tail[i] = read(channel, i) * this.#window[this.#hop + i];
		}
		this.#follow(read, 0);
	}

	// The offset from `start` whose frame best continues the last, by normalized cross-correlation.
	#seek(read: Source, start: number): number {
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
		return best;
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
		this.#follow(read, at + hop);
	}

	#follow(read: Source, from: number): void {
		for (let j = 0; j < this.#natural.length; j++) this.#natural[j] = this.#mono(read, from + j * DECIMATE);
	}

	#mono(read: Source, i: number): number {
		let sum = 0;
		for (let channel = 0; channel < this.channels; channel++) sum += read(channel, i);
		return sum;
	}
}
