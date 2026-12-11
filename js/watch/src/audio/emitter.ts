import { Effect, type Getter, getter, type Inputs, type Readonlys, readonlys, Signal } from "@moq/signals";
import type { Decoder } from "./decoder";

// The time constant of a volume change: 95% of the way there in three of them.
const FADE_TIME = 0.03;

export type EmitterInput = {
	volume: Getter<number>;

	// Silences the audio and stops the download. Muted samples aren't worth the bandwidth,
	// and the decoder keeps the AudioContext warm so unmuting is still instant.
	muted: Getter<boolean>;

	// Pauses playback, which also stops the download.
	paused: Getter<boolean>;
};

/** Constructor properties for {@link Emitter}. */
export type EmitterProps = Inputs<EmitterInput> & {
	/** Decoder supplying PCM. */
	source: Decoder;
};

type EmitterOutput = {
	// Whether audio should be downloaded. Wired into the decoder's `enabled` input by the owner.
	enabled: Signal<boolean>;
};

// A helper that emits audio directly to the speakers.
export class Emitter {
	readonly source: Decoder;

	readonly in: Readonlys<EmitterInput>;

	readonly #out: EmitterOutput = {
		enabled: new Signal<boolean>(false),
	};
	readonly out = readonlys(this.#out);

	#signals = new Effect();

	// The gain node used to adjust the volume.
	#gain = new Signal<GainNode | undefined>(undefined);

	constructor(props: EmitterProps) {
		this.source = props.source;
		this.in = {
			volume: getter(props?.volume ?? 0.5),
			muted: getter(props?.muted ?? false),
			paused: getter(props?.paused ?? false),
		};

		// Only download while playing audible audio. Pausing or muting stops it.
		this.#signals.run((effect) => {
			const enabled = !effect.get(this.in.paused) && !effect.get(this.in.muted);
			this.#out.enabled.set(enabled);
		});

		this.#signals.run((effect) => {
			const root = effect.get(this.source.out.root);
			if (!root) return;

			const gain = new GainNode(root.context, { gain: effect.get(this.in.volume) });
			root.connect(gain);

			effect.set(this.#gain, gain);

			effect.run((inner) => {
				// We only connect/disconnect when enabled to save power.
				// Otherwise the worklet keeps running in the background returning 0s.
				const enabled = inner.get(this.#out.enabled);
				if (!enabled) return;

				gain.connect(root.context.destination); // speakers
				inner.cleanup(() => gain.disconnect());
			});
		});

		this.#signals.run((effect) => {
			const gain = effect.get(this.#gain);
			if (!gain) return;

			// Never a ramp cut short by the next change: Firefox has no cancelAndHoldAtTime, so a
			// canceled ramp snaps the gain back to where it started, a click per step of a dragged slider.
			// A target takes over from wherever the gain is.
			gain.gain.setTargetAtTime(effect.get(this.in.volume), gain.context.currentTime, FADE_TIME);
		});
	}

	close() {
		this.#signals.close();
	}
}
