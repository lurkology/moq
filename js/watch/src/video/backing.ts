const performance = globalThis.performance;

export type Size = { width: number; height: number };

/**
 * The canvas size to paint `display` at: the picture fitted into `box` (device pixels) times `scale`, never
 * larger than the source. A canvas that holds every source pixel of a 4K picture shown at 1000px costs a software
 * renderer its frame rate converting pixels nobody sees.
 */
export function backing(display: Size, box: Size | undefined, scale: number): Size {
	if (!box || box.width <= 0 || box.height <= 0) return display;
	const fit = Math.min(1, scale * Math.min(box.width / display.width, box.height / display.height));
	return {
		width: Math.max(1, Math.round(display.width * fit)),
		height: Math.max(1, Math.round(display.height * fit)),
	};
}

type Level = { scale: number; smooth: boolean };

// Sharpest first. Chromium's software canvas filters a scaled VideoFrame at full resolution, about twice the cost
// of sampling it unfiltered; Firefox converts the whole frame on every read whatever it's drawn at, so only fewer
// canvas pixels help it.
const LEVELS: Level[] = [
	{ scale: 2, smooth: true },
	{ scale: 2, smooth: false },
	{ scale: 1, smooth: true },
	{ scale: 1, smooth: false },
];

// A draw past this misses a 60 Hz frame.
const BUDGET_MS = 16;
const SAMPLES = 30;
// Draws right after a start or a rendition switch run slow while the decoder works off its first group, and judging
// from them settled players on a level they didn't need.
const WARMUP_MS = 2000;

/**
 * Steps the paint down from the sharpest level while the median draw runs over budget, then stays. When no level
 * keeps up, settles on the fastest, unless a sharper one is within 10% of it.
 */
export class Ladder {
	#level = 0;
	#samples: number[] = [];
	#tried: number[] = [];
	#settled = false;
	#from = performance.now() + WARMUP_MS;

	get scale(): number {
		return LEVELS[this.#level].scale;
	}

	get smooth(): boolean {
		return LEVELS[this.#level].smooth;
	}

	/** Records one draw's duration; true when the level changed. */
	record(ms: number): boolean {
		if (this.#settled || performance.now() < this.#from) return false;
		this.#samples.push(ms);
		if (this.#samples.length < SAMPLES) return false;

		const sorted = this.#samples.sort((a, b) => a - b);
		const median = sorted[sorted.length >> 1];
		this.#samples = [];
		this.#tried[this.#level] = median;

		if (median <= BUDGET_MS) {
			this.#settled = true;
			return false;
		}
		if (this.#level < LEVELS.length - 1) {
			this.#level++;
			return true;
		}

		let best = 0;
		for (let i = 1; i < this.#tried.length; i++) {
			if (this.#tried[i] < this.#tried[best] * 0.9) best = i;
		}
		this.#settled = true;
		const changed = best !== this.#level;
		this.#level = best;
		return changed;
	}

	reset() {
		this.#level = 0;
		this.#samples = [];
		this.#tried = [];
		this.#settled = false;
		this.#from = performance.now() + WARMUP_MS;
	}
}
