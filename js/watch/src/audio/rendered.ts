// What the worklet actually rendered: for each render quantum, the context time it started at and where in the media
// the ring read from. The output reports which context time is at the speaker (`getOutputTimestamp`), and this is
// what turns that into the media being heard, through every stretch, slew, hold and dry spell in between, rather than
// projecting the playhead back along a straight line.

/** Render quanta kept: about 2.7 s at 48 kHz, past any output latency. */
export const RENDERED = 1024;

/** The shared history the worklet writes and the main thread reads. */
export interface RenderedInit {
	// The context time each quantum started at.
	times: SharedArrayBuffer;
	// Where the ring read from at that time, and the timeline it was on (see `SharedRingBuffer`).
	reads: SharedArrayBuffer;
	// Quanta written so far.
	count: SharedArrayBuffer;
}

export function allocRendered(): RenderedInit {
	return {
		times: new SharedArrayBuffer(RENDERED * Float64Array.BYTES_PER_ELEMENT),
		reads: new SharedArrayBuffer(RENDERED * 2 * Int32Array.BYTES_PER_ELEMENT),
		count: new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT),
	};
}

/** AudioWorklet side. */
export class RenderedWriter {
	readonly #times: Float64Array;
	readonly #reads: Int32Array;
	readonly #count: Int32Array;

	constructor(init: RenderedInit) {
		this.#times = new Float64Array(init.times);
		this.#reads = new Int32Array(init.reads);
		this.#count = new Int32Array(init.count);
	}

	record(at: number, read: number, timeline: number): void {
		const n = Atomics.load(this.#count, 0);
		const slot = n % RENDERED;
		this.#times[slot] = at;
		this.#reads[slot * 2] = read;
		this.#reads[slot * 2 + 1] = timeline;
		// Published last, so a reader never sees the count of a slot it can't read yet.
		Atomics.store(this.#count, 0, (n + 1) | 0);
	}
}

/** Main thread side: the read position, between two samples if need be, that was rendering at context time `at`. */
export class RenderedReader {
	readonly #times: Float64Array;
	readonly #reads: Int32Array;
	readonly #count: Int32Array;

	constructor(init: RenderedInit) {
		this.#times = new Float64Array(init.times);
		this.#reads = new Int32Array(init.reads);
		this.#count = new Int32Array(init.count);
	}

	at(at: number): { read: number; timeline: number } | undefined {
		const n = Atomics.load(this.#count, 0);
		// The newest slots, short of the one the worklet may be writing over.
		for (let back = 1; back < Math.min(n, RENDERED - 1); back++) {
			const slot = (n - back) % RENDERED;
			const time = this.#times[slot];
			if (time > at) continue;
			const read = this.#reads[slot * 2];
			const timeline = this.#reads[slot * 2 + 1];
			if (back === 1) return { read, timeline };
			const next = (slot + 1) % RENDERED;
			if (this.#reads[next * 2 + 1] !== timeline) return { read, timeline };
			const span = this.#times[next] - time;
			const share = span > 0 ? Math.min(1, (at - time) / span) : 0;
			return { read: read + ((this.#reads[next * 2] - read) | 0) * share, timeline };
		}
		return undefined;
	}
}

/** The postMessage path's copy: pairs of context time and media timestamp, as the worklet sends them. */
export class RenderedLog {
	#times: number[] = [];
	#timestamps: number[] = [];

	add(pairs: number[]): void {
		for (let i = 0; i + 1 < pairs.length; i += 2) {
			this.#times.push(pairs[i]);
			this.#timestamps.push(pairs[i + 1]);
		}
		const over = this.#times.length - RENDERED;
		if (over > 0) {
			this.#times.splice(0, over);
			this.#timestamps.splice(0, over);
		}
	}

	clear(): void {
		this.#times = [];
		this.#timestamps = [];
	}

	/** The media timestamp, in microseconds, that was rendering at context time `at`. */
	at(at: number): number | undefined {
		for (let i = this.#times.length - 1; i >= 0; i--) {
			if (this.#times[i] > at) continue;
			if (i === this.#times.length - 1) return this.#timestamps[i];
			const span = this.#times[i + 1] - this.#times[i];
			const share = span > 0 ? Math.min(1, (at - this.#times[i]) / span) : 0;
			return this.#timestamps[i] + (this.#timestamps[i + 1] - this.#timestamps[i]) * share;
		}
		return undefined;
	}
}
