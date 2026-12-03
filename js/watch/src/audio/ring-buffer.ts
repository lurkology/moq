import { Time } from "@moq/net";
import { headroomSamples } from "./latency";
import { Declick, edges, FADE_CLEAR, fadeSamples, plan, resample, Slew } from "./slew";
import { STRETCH_ABOVE, Stretch } from "./stretch";

export class AudioRingBuffer {
	#buffer: Float32Array[];
	#writeIndex = 0;
	#readIndex = 0;

	readonly rate: number;
	readonly channels: number;
	#stalled = true;

	// Buffered mode: play through everything buffered without skipping ahead.
	readonly #buffered: boolean;
	// Un-stall threshold in samples (how much to buffer before playback starts).
	#latencySamples: number;
	// Whether the read/write indices have been anchored to the first inserted sample.
	#anchored = false;
	// Samples of silence to play before reading on, set by `align`.
	#hold = 0;
	#slew: Slew;
	#speed = 1;
	// The clock's own speed, which `#speed` is, slewed.
	#clockRate = 1;
	// Samples played off the clock's debt so far: how much further than real time the stretch has read.
	#gained = 0;
	// How far past the read index, in a fraction of a sample, a slewed read left the playhead.
	#phase = 0;
	// The time-stretch a catch-up plays through, and where it last left the read index, which anything else moving
	// it ends.
	#stretch: Stretch | undefined;
	#stretched: number | undefined;
	// Whether the last quantum ended in silence, so the next one fades in.
	#silent = true;
	#held = false;
	// Where the last quantum that played left the read index, and the fades around what moves it since.
	#expected: number | undefined;
	#declick: Declick;
	// The last quantum already faded out, with nothing after it.
	#closed = false;
	readonly #slot = (position: number) => {
		const length = this.#buffer[0].length;
		return ((position % length) + length) % length;
	};

	constructor(props: {
		rate: number;
		channels: number;
		latency: Time.Milli;
		buffered?: boolean;
	}) {
		if (props.channels <= 0) throw new Error("invalid channels");
		if (props.rate <= 0) throw new Error("invalid sample rate");
		if (props.latency <= 0) throw new Error("invalid latency");

		this.#latencySamples = Math.ceil(props.rate * Time.Second.fromMilli(props.latency));
		if (this.#latencySamples === 0) throw new Error("empty buffer");

		this.rate = props.rate;
		this.#slew = new Slew(props.rate);
		this.#declick = new Declick(props.channels, props.rate);
		this.channels = props.channels;
		this.#buffered = props.buffered ?? false;

		// The ring holds the latency floor as PCM. Buffered mode gives it headroom above the floor
		// so the backpressure-paced decode loop (on the main thread) doesn't overflow-drop; the rest
		// of the lookahead stays encoded upstream.
		const capacity = this.#capacityFor(this.#latencySamples);

		this.#buffer = [];
		for (let i = 0; i < this.channels; i++) {
			this.#buffer[i] = new Float32Array(capacity);
		}
	}

	#capacityFor(latencySamples: number): number {
		return this.#buffered ? latencySamples * 2 : latencySamples + headroomSamples(this.rate);
	}

	get stalled(): boolean {
		return this.#stalled;
	}

	get timestamp(): Time.Micro {
		return Time.Micro.fromSecond((this.#readIndex / this.rate) as Time.Second);
	}

	/** The media timestamp of the next sample out, which a stretch under way plays behind what it has read. */
	get emitting(): Time.Micro {
		const behind = this.#stretch?.engaged && this.#stretched === this.#readIndex ? this.#stretch.next : 0;
		return Time.Micro.fromSecond(((this.#readIndex + behind) / this.rate) as Time.Second);
	}

	/** Whether an insert has anchored the indices since creation or the last reset. */
	get anchored(): boolean {
		return this.#anchored;
	}

	get length(): number {
		return this.#writeIndex - this.#readIndex;
	}

	get capacity(): number {
		return this.#buffer[0]?.length;
	}

	resize(latency: Time.Milli): void {
		const latencySamples = Math.ceil(this.rate * Time.Second.fromMilli(latency));

		// Buffered, a deeper floor parks playback until it refills. Live, the clock alignment keeps the
		// playhead where it belongs, and the floor only decides when a stalled ring starts again.
		if (this.#buffered && latencySamples > this.#latencySamples) this.#stalled = true;
		this.#latencySamples = latencySamples;

		const newCapacity = this.#capacityFor(this.#latencySamples);
		if (newCapacity !== this.capacity) this.#reallocate(newCapacity);

		// Resume a refill that the buffer already covers, which `write` would only notice on the
		// next frame, never for a source that has stopped.
		if (latencySamples > 0 && this.length >= latencySamples) this.#stalled = false;
	}

	#reallocate(newCapacity: number): void {
		if (newCapacity === 0) throw new Error("empty buffer");

		const newBuffer: Float32Array[] = [];
		for (let i = 0; i < this.channels; i++) {
			newBuffer[i] = new Float32Array(newCapacity);
		}

		// Copy existing data, preserving the most recent samples
		const samplesToKeep = Math.min(this.length, newCapacity);
		if (samplesToKeep > 0) {
			// Copy the most recent samples (closest to writeIndex)
			const copyStart = this.#writeIndex - samplesToKeep;
			// A slewed read interpolates from the sample before the playhead, so that one comes along if it fits.
			const lead = samplesToKeep < newCapacity && samplesToKeep < this.capacity ? 1 : 0;
			for (let channel = 0; channel < this.channels; channel++) {
				const src = this.#buffer[channel];
				const dst = newBuffer[channel];
				for (let i = -lead; i < samplesToKeep; i++) {
					const srcPos = (((copyStart + i) % src.length) + src.length) % src.length;
					const dstPos = (((copyStart + i) % dst.length) + dst.length) % dst.length;
					dst[dstPos] = src[srcPos];
				}
			}
		}

		// Update state for the new buffer, only stall if empty.
		this.#buffer = newBuffer;
		this.#readIndex = this.#writeIndex - samplesToKeep;
		if (samplesToKeep === 0) this.#stalled = true;
	}

	write(timestamp: Time.Micro, data: Float32Array[]): void {
		if (data.length !== this.channels) throw new Error("wrong number of channels");

		let start = Math.round(Time.Second.fromMicro(timestamp) * this.rate);
		let samples = data[0].length;

		// Anchor both indices to the first sample so we play from its timestamp instead of
		// gap-filling silence from index 0 to a large timestamp, which would both waste the
		// ring on zeros and report a playhead a floor behind the first real sample.
		if (!this.#anchored) {
			this.#readIndex = start;
			this.#writeIndex = start;
			this.#anchored = true;
		}

		// Ignore samples that are too old (before the read index)
		let offset = this.#readIndex - start;
		if (offset > samples) {
			// All samples are too old, ignore them
			return;
		} else if (offset > 0) {
			// Some samples are too old, skip them
			samples -= offset;
			start += offset;
		} else {
			offset = 0;
		}

		const end = start + samples;

		// Check if we need to discard old samples to prevent overflow
		const overflow = end - this.#readIndex - this.#buffer[0].length;
		if (overflow >= 0) {
			// Discard old samples and exit stalled mode
			this.#stalled = false;
			this.#readIndex += overflow;
		}

		// Fill gaps with zeros if there's a discontinuity
		// A gap's edges are faded here, where the samples around it are at hand: a stretch reads far past the
		// playhead and plays what it finds. What came before only where the reader is too far off to have read it.
		const ramp = fadeSamples(this.rate);
		const fade = start - this.#writeIndex >= ramp && offset === 0 ? Math.min(ramp, samples) : 0;
		if (start > this.#writeIndex) {
			const gapSize = Math.min(start - this.#writeIndex, this.#buffer[0].length);
			if (gapSize === 1) {
				console.warn("floating point inaccuracy detected");
			}

			const before = fade > 0 && this.#writeIndex - ramp - this.#readIndex > this.rate * FADE_CLEAR ? ramp : 0;
			for (let channel = 0; channel < this.channels; channel++) {
				const dst = this.#buffer[channel];
				for (let i = 0; i < before; i++) {
					dst[this.#slot(this.#writeIndex - 1 - i)] *= (i + 1) / (ramp + 1);
				}
				for (let i = 0; i < gapSize; i++) {
					const writePos = (this.#writeIndex + i) % dst.length;
					dst[writePos] = 0;
				}
			}
		}

		// Write the actual samples
		for (let channel = 0; channel < this.channels; channel++) {
			let src = data[channel];
			src = src.subarray(src.length - samples);

			const dst = this.#buffer[channel];
			if (src.length !== samples) throw new Error("mismatching number of samples");

			for (let i = 0; i < samples; i++) {
				const writePos = (start + i) % dst.length;
				dst[writePos] = i < fade ? (src[i] * (i + 1)) / (ramp + 1) : src[i];
			}
		}

		// Update write index, but only if we're moving forward
		if (end > this.#writeIndex) {
			this.#writeIndex = end;
		}

		// Start playback once we've buffered the latency target.
		if (this.length >= this.#latencySamples) {
			this.#stalled = false;
		}
	}

	/**
	 * Drop buffered samples at or after `timestamp`, keeping whatever is already due.
	 *
	 * A successor track overwrites the slots its own samples land on, but anything the previous
	 * track wrote beyond them would otherwise still play once the successor runs out.
	 */
	truncate(timestamp: Time.Micro): void {
		const target = Math.round(Time.Second.fromMicro(timestamp) * this.rate);
		if (target >= this.#writeIndex) return;
		// Never retreat past the playhead: those samples are already due.
		this.#writeIndex = Math.max(target, this.#readIndex);
	}

	/**
	 * Move the playhead to `timestamp` when it is further than `tolerance` from it: skip ahead to a later one, or
	 * hold in silence until an earlier one comes due. A hold never deepens the ring past its capacity, which the
	 * overflow path would skip straight back off.
	 */
	align(timestamp: Time.Micro, tolerance: Time.Micro, rate = 1): void {
		if (!this.#anchored || this.#stalled) return;
		const target = Math.round(Time.Second.fromMicro(timestamp) * this.rate);
		const error = target - (this.#readIndex - this.#hold);
		this.#clockRate = rate;
		if (Math.abs(error) <= Time.Second.fromMicro(tolerance) * this.rate) {
			this.#speed = rate * this.#slew.update(error);
			return;
		}

		this.#slew.reset();
		this.#speed = rate;
		if (error > 0) {
			this.#hold = 0;
			// Never past what was written: through a gap the playhead waits where the audio stopped, which is where
			// the clock takes up again once a stall's debt holds it back (see `Sync`).
			this.#readIndex = Math.max(this.#readIndex, Math.min(target, this.#writeIndex));
			return;
		}
		this.#hold = Math.max(0, Math.min(-error, this.capacity - this.length));
	}

	// Flush all buffered samples and re-stall, ready to anchor the next utterance.
	reset(): void {
		this.#hold = 0;
		this.#slew.reset();
		this.#speed = 1;
		this.#phase = 0;
		this.#readIndex = 0;
		this.#writeIndex = 0;
		this.#stalled = true;
		this.#anchored = false;
	}

	/** Samples played off the clock's debt so far, past what the slew read. */
	get gained(): number {
		return this.#gained;
	}

	#gain(consumed: number, frames: number): void {
		this.#gained += consumed - (frames * this.#speed) / this.#clockRate;
	}

	read(output: Float32Array[]): number {
		this.#held = false;
		const silent = this.#silent;
		const count = this.#fill(output);
		this.#declick.tail(output, count);
		// A hold plays silence too, which the next quantum fades in from.
		this.#silent = this.#held || edges(output, count, this.rate, false);
		this.#declick.onset(output, count, silent && count > 0);
		this.#closed = count === output[0].length && !this.#held && this.#gap();
		if (this.#closed) this.#declick.close(output);
		return count;
	}

	// Whether nothing follows what was just read: under a fade's length is left in the ring, or that much of
	// zeros comes next, a gap the writer filled.
	#gap(): boolean {
		const from = this.#expected;
		if (from === undefined || from !== this.#readIndex) return false;
		if (this.#stretch?.engaged && this.#stretched === from) return false;
		const ramp = this.#declick.ramp;
		if (this.#writeIndex - from < ramp) return true;
		for (let i = 0; i < ramp; i++) {
			for (const samples of this.#buffer) if (samples[this.#slot(from + i)] !== 0) return false;
		}
		return true;
	}

	// The quantum being filled doesn't go on from where the last one left off: keep what would have played there,
	// to fade out under it.
	#cut(): void {
		const from = this.#expected;
		if (from === undefined || this.#silent || this.#closed) return;
		const stretch = this.#stretch;
		this.#declick.keep((into, n) => {
			if (stretch?.engaged && this.#stretched === from) return stretch.peek(into, n);
			// As far as was written. A ring that was reset says nothing was, and still holds the samples.
			const left = this.#writeIndex - from;
			const kept = left > 0 && left < n ? left : n;
			for (let channel = 0; channel < this.channels; channel++) {
				for (let i = 0; i < kept; i++) into[channel][i] = this.#buffer[channel][this.#slot(from + i)];
			}
			return kept;
		});
	}

	#fill(output: Float32Array[]): number {
		if (output.length !== this.channels) throw new Error("wrong number of channels");
		if (this.#stalled || this.#hold > 0 || (this.#expected !== undefined && this.#readIndex !== this.#expected)) {
			this.#cut();
		}
		if (this.#stalled || this.#hold > 0) this.#phase = 0;
		if (this.#stalled) return 0;

		if (this.#hold > 0) {
			this.#hold = Math.max(0, this.#hold - output[0].length);
			for (const channel of output) channel.fill(0);
			this.#held = true;
			return output[0].length;
		}

		const frames = output[0].length;
		this.#stretch ??= new Stretch(this.channels, this.rate);
		const stretch = this.#stretch;
		if (this.#stretched !== this.#readIndex) stretch.reset();
		if (stretch.engaged || Math.abs(this.#speed - 1) > STRETCH_ABOVE) {
			const buffer = this.#buffer;
			const at = this.#slot;
			const read = this.#readIndex;
			const done = stretch.process(
				output,
				this.#speed,
				(channel, i) => buffer[channel][at(read + i)],
				this.length,
			);
			if (done !== undefined) {
				this.#phase = 0;
				this.#gain(done.consumed, done.filled);
				this.#readIndex += done.consumed;
				this.#stretched = this.#readIndex;
				this.#expected = this.#readIndex;
				return done.filled;
			}
		}

		// A catch-up speed the stretch didn't take, for want of input to stretch, plays at speed: resampled it would
		// be heard as a rise in pitch.
		const slewed = Math.abs(this.#speed - 1) > STRETCH_ABOVE ? 1 : this.#speed;
		if (slewed !== 1 || this.#phase !== 0) {
			const next = plan(this.#phase, slewed, frames);
			if (this.length >= next.consumed + 3) {
				for (let channel = 0; channel < this.channels; channel++) {
					resample(
						this.#buffer[channel],
						this.#slot,
						this.#readIndex,
						this.#phase,
						next.step,
						output[channel],
					);
				}
				if (slewed === this.#speed) this.#gain(next.consumed, frames);
				this.#readIndex += next.consumed;
				this.#expected = this.#readIndex;
				this.#phase = next.phase;
				return frames;
			}
			// Too little left to read around: drop the fraction and play what there is as it is.
			this.#phase = 0;
		}

		const samples = Math.min(this.#writeIndex - this.#readIndex, output[0].length);
		if (samples === 0) return 0;

		for (let channel = 0; channel < this.channels; channel++) {
			const dst = output[channel];
			const src = this.#buffer[channel];

			if (dst.length !== output[0].length) throw new Error("mismatching number of samples");

			for (let i = 0; i < samples; i++) {
				const readPos = (this.#readIndex + i) % src.length;
				dst[i] = src[readPos];
			}
		}

		this.#readIndex += samples;
		this.#expected = this.#readIndex;
		return samples;
	}
}
