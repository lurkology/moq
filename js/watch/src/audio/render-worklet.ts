import type { Time } from "@moq/net";
import type { Message, State } from "./render";
import { RenderedWriter } from "./rendered";
import { AudioRingBuffer } from "./ring-buffer";
import { SharedRingBuffer } from "./shared-ring-buffer";

class Render extends AudioWorkletProcessor {
	// Set after init, depending on which path the main thread chose.
	#backend?: SharedRingBuffer | AudioRingBuffer;
	#underflow = 0;
	#stateCounter = 0;
	#epoch = 0;
	// What each quantum rendered: shared, or sent with the next state.
	#rendered?: RenderedWriter;
	#log: number[] = [];

	constructor() {
		super();

		this.port.onmessage = (event: MessageEvent<Message>) => {
			const msg = event.data;
			if (msg.type === "init-shared") {
				console.log("[audio-worklet] init-shared: using SharedArrayBuffer path");
				const previous = this.#backend instanceof SharedRingBuffer ? this.#backend : undefined;
				this.#backend = new SharedRingBuffer(msg, previous);
				this.#rendered = new RenderedWriter(msg.rendered);
				this.#underflow = 0;
			} else if (msg.type === "init-post") {
				console.log("[audio-worklet] init-post: using postMessage path");
				this.#backend = new AudioRingBuffer(msg);
				this.#underflow = 0;
			} else if (msg.type === "data") {
				// Only meaningful in post mode.
				if (this.#backend instanceof AudioRingBuffer) this.#backend.write(msg.timestamp, msg.data);
			} else if (msg.type === "latency") {
				// Only meaningful in post mode.
				if (this.#backend instanceof AudioRingBuffer) this.#backend.resize(msg.latency);
			} else if (msg.type === "align") {
				// Only meaningful in post mode; shared mode aligns via the control array.
				if (this.#backend instanceof AudioRingBuffer) {
					const late = Math.max(0, currentTime - msg.at) * 1_000_000 * msg.rate;
					this.#backend.align((msg.timestamp + late) as Time.Micro, msg.tolerance, msg.rate);
				}
			} else if (msg.type === "truncate") {
				// Only meaningful in post mode; shared mode truncates via the control array.
				if (this.#backend instanceof AudioRingBuffer) this.#backend.truncate(msg.timestamp);
			} else if (msg.type === "reset") {
				// Only meaningful in post mode; shared mode resets via the control array.
				if (this.#backend instanceof AudioRingBuffer) this.#backend.reset();
				this.#epoch = msg.epoch;
			}
		};
	}

	process(_inputs: Float32Array[][], outputs: Float32Array[][], _parameters: Record<string, Float32Array>) {
		const output = outputs[0];
		const backend = this.#backend;
		if (backend instanceof SharedRingBuffer) {
			const cursor = backend.cursor;
			this.#rendered?.record(currentTime, cursor.read, cursor.timeline);
		} else if (backend?.anchored) {
			this.#log.push(currentTime, backend.timestamp);
		}
		const samplesRead = backend?.read(output) ?? 0;

		if (samplesRead < output[0].length) {
			this.#underflow += output[0].length - samplesRead;
		} else if (this.#underflow > 0 && backend) {
			console.debug(`audio underflow: ${Math.round((1000 * this.#underflow) / backend.rate)}ms`);
			this.#underflow = 0;
		}

		// In post mode the main thread can't read worklet state directly, so we
		// periodically ship it across via postMessage. In shared mode the main
		// thread reads the shared control array directly.
		if (backend instanceof AudioRingBuffer) {
			this.#stateCounter++;
			if (this.#stateCounter >= 5) {
				this.#stateCounter = 0;
				const state: State = {
					type: "state",
					timestamp: backend.timestamp,
					stalled: backend.stalled,
					anchored: backend.anchored,
					at: currentTime + output[0].length / sampleRate,
					rendered: this.#log,
					gained: Math.round(backend.gained),
					epoch: this.#epoch,
				};
				this.port.postMessage(state);
				this.#log = [];
			}
		}

		return true;
	}
}

registerProcessor("render", Render);
