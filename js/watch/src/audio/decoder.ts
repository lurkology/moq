import * as Catalog from "@moq/hang/catalog";
import * as Container from "@moq/hang/container";
import * as Util from "@moq/hang/util";
import type * as Moq from "@moq/net";
import { Time } from "@moq/net";
import {
	type Computed,
	Effect,
	type Getter,
	getter,
	type Inputs,
	type Readonlys,
	readonlys,
	Signal,
} from "@moq/signals";
import { base64ToBytes } from "../base64";
import { nextMedia, Retry, subscribeMedia } from "../media";

import { NUDGE, type Sync } from "../sync";
import { type AudioBuffer, createAudioBuffer } from "./buffer";
import { type DecoderConfig, decoderConfig, type PlaybackIdentity, playbackIdentity } from "./config";
import { Handover } from "./handover";
import { ringSamples } from "./latency";
import { Order } from "./order";
// Compiled and inlined as a blob URL via vite-plugin-worklet.
import RenderWorklet from "./render-worklet.ts?worklet";
import type { Source } from "./source";
import { STRETCH_ABOVE } from "./stretch";
import { type DecodedSpan, Terminal } from "./terminal";
import { type Before, Timeline } from "./timeline";
import { Underruns } from "./underrun";
import { Warmup } from "./warmup";

type Next = NonNullable<Awaited<ReturnType<Container.Consumer["next"]>>>;
type FrameNext = Next & { frame: NonNullable<Next["frame"]> };

const LEGACY_WARMUP_CALLBACKS = 3;

// How long the playhead may stand still with this much decoded ahead of it before the graph is rebuilt.
const WEDGED_FOR = 5000;
const WEDGED_QUEUE = 1000;
// A rebuild that didn't help won't help again soon: no output device, or a policy that keeps it off.
const REBUILD_EVERY = 30_000;

// How long a packet plays, in microseconds, where the codec says: Opus in its TOC, AAC in 1024-sample frames.
function packetDuration(config: AudioDecoderConfig, payload: Uint8Array): number | undefined {
	if (config.codec === "opus") {
		const frames = opusFrames(payload);
		return frames && frames.frame * frames.count;
	}
	if (config.codec.startsWith("mp4a") && config.sampleRate) return (1024 * 1_000_000) / config.sampleRate;
	return undefined;
}

/** The length of one frame of an Opus packet in microseconds, and how many it holds (RFC 6716 section 3.1). */
function opusFrames(packet: Uint8Array): { frame: number; count: number } | undefined {
	const toc = packet[0];
	if (toc === undefined) return undefined;
	const config = toc >> 3;
	// SILK: 10, 20, 40, 60ms; hybrid: 10, 20ms; CELT: 2.5, 5, 10, 20ms
	const frame =
		config < 12
			? [10_000, 20_000, 40_000, 60_000][config % 4]
			: config < 16
				? [10_000, 20_000][config % 2]
				: [2_500, 5_000, 10_000, 20_000][config % 4];
	const code = toc & 0x3;
	const count = code === 0 ? 1 : code < 3 ? 2 : (packet[1] ?? 0) & 0x3f;
	return frame && count ? { frame, count } : undefined;
}

// A frame that starts this close to where the previous one ended is written right after it. RTMP stamps
// in whole milliseconds, so a 1024-sample AAC frame (21.33ms) lands 21 or 22ms after the last one;
// written where it says, every frame left a gap or cut into its neighbor, which Firefox, unlike
// Chrome, passes through from the container to the decoded audio.
const CONTIGUOUS = 2000 as Time.Micro;

const performance = globalThis.performance;

// How far past two device periods the hint asks, in seconds: enough to round up to a third (see `latencyHint`).
const PERIOD_MARGIN = 0.0005;
// The buffers an output that keeps running dry is given, in turn, and how often it is checked (see `#runUnderruns`).
const DEEPER = [0.03, 0.05, 0.1];
const UNDERRUN_POLL = 1000;

// `AudioContext.playbackStats`, which only Chrome has: the holes the output played for want of samples.
type PlaybackStats = { underrunEvents: number };

// An output timestamp further than this from now, in ms, either way, isn't one to map the speaker by (see `#speaker`).
const OUTPUT_STALE = 1000;
// Firefox's output timestamps are the output latency early (see `#speaker`).
const FIREFOX = typeof navigator !== "undefined" && /Firefox\//.test(navigator.userAgent);

// The device buffer is how long the audio thread can be held up before the output plays a hole. Measured on Windows,
// one 10 ms period ("interactive") rides out about 15 ms, 20 ms about 40, 30 ms about 50, 50 ms about 60 and 100 ms
// over 70. A hole also sets the context's clock back by its length, which the alignment then chases, so a shallow
// buffer costs more than the holes. A period isn't the same length on every device, so the hint is just over two of
// this one's, which Chrome rounds up to three (an "interactive" context's base latency is one): 30 ms of the usual
// 10 ms periods. An output that runs dry even so is given a deeper one (see `#runUnderruns`), which every later
// output on the page starts with.
let period: number | undefined;
let deepened = 0;
function median(values: number[]): number {
	return [...values].sort((a, b) => a - b)[values.length >> 1];
}

function latencyHint(sampleRate: number): AudioContextLatencyCategory | number {
	const pinned = pinnedBuffer();
	if (pinned !== undefined) return pinned;
	if (period === undefined) {
		const probe = new AudioContext({ latencyHint: "interactive", sampleRate });
		period = probe.baseLatency || 0;
		void probe.close();
	}
	return Math.max(period * 2 + PERIOD_MARGIN, deepened);
}

// `?buffer=` on the page (a hint's name, or milliseconds) pins the device buffer, to try others on a listener's own
// output.
function pinnedBuffer(): AudioContextLatencyCategory | number | undefined {
	const asked = typeof location === "undefined" ? null : new URLSearchParams(location.search).get("buffer");
	if (asked === "interactive" || asked === "balanced" || asked === "playback") return asked;
	const ms = Number(asked);
	return asked && Number.isFinite(ms) && ms > 0 ? ms / 1000 : undefined;
}

// How far the playhead may sit from the clock before it skips or holds to meet it. Every such correction is heard;
// inside it the ring slews instead (see `Slew`), and lip sync is hard to notice inside about this much.
const ALIGN_TOLERANCE = 30_000 as Time.Micro;
const ALIGN_EVERY = 250;

// The device's latency is read again this often, since it changes with the output, and taken up only when it
// moved this far: every change of the delay is heard. A Bluetooth output's report wanders by tens of ms around a
// latency that stays put, so it is the median of the last few readings that has to move.
const OUTPUT_POLL = 1000;
const OUTPUT_STEP = Time.Milli(10);
const OUTPUT_READINGS = 5;

// The audio is steered by when its samples render, on the context's clock, plus the device latency the delay
// already holds: where the output says its speaker is (see `#speaker`) moves with every re-estimate of that latency,
// by hundreds of ms on an output that is starved or renegotiating, and audio that chased it sped up and then held
// in silence when the estimate came back. The picture keeps to what is heard instead. The context's clock sits a
// fixed way from the wall clock but for the holes it plays and its drift, and is read a device buffer at a time, so
// the offset is the median of this many alignments.
const CLOCK_READINGS = 21;

export type DecoderInput = {
	// Whether to download the audio track. Defaults to true.
	enabled: Getter<boolean>;
};

/** Constructor properties for {@link Decoder}. */
export type DecoderProps = Inputs<DecoderInput> & {
	/** Rendition selector supplying encoded audio. */
	source: Source;
	/** Shared playback clock. */
	sync: Sync;
};

type DecoderOutput = {
	context: Signal<AudioContext | undefined>;

	// The root of the audio graph, which can be used for custom visualizations.
	// Downcast to AudioNode so it matches Publish.Audio
	root: Signal<AudioNode | undefined>;

	sampleRate: Signal<number | undefined>;
	stats: Signal<Stats | undefined>;

	// Current playback timestamp from worklet
	timestamp: Signal<Time.Milli | undefined>;

	// Whether the audio buffer is stalled (waiting to fill)
	stalled: Signal<boolean>;

	// Combined buffered ranges (network jitter + decode buffer)
	buffered: Signal<Container.BufferedRanges>;
};

/** Cumulative audio statistics since the decoder started. */
export interface Stats {
	/** Number of encoded bytes received. */
	bytesReceived: number;
}

/**
 * Downloads audio from a track and emits it to an AudioContext.
 *
 * The user is responsible for hooking up audio to speakers, an analyzer, etc.
 */
export class Decoder {
	readonly in: Readonlys<DecoderInput>;
	readonly source: Source;
	readonly sync: Sync;

	readonly #out: DecoderOutput = {
		context: new Signal<AudioContext | undefined>(undefined),
		root: new Signal<AudioNode | undefined>(undefined),
		sampleRate: new Signal<number | undefined>(undefined),
		stats: new Signal<Stats | undefined>(undefined),
		timestamp: new Signal<Time.Milli | undefined>(undefined),
		stalled: new Signal<boolean>(true),
		buffered: new Signal<Container.BufferedRanges>([]),
	};
	readonly out = readonlys(this.#out);

	// Decode buffer: audio sent to worklet but not yet played
	#decodeBuffered = new Signal<Container.BufferedRanges>([]);

	// Audio ring bridging main thread and worklet (shared memory or postMessage transport).
	#ring: AudioBuffer | undefined;

	// The rate the decoder actually outputs, learned from the first decoded frame. This is the source
	// of truth for the graph: a decoder can output a different rate than it was configured with (e.g.
	// Opus decodes to 48kHz on Chrome/Firefox but to the configured rate on Safari). Until a frame
	// arrives we pre-build the graph from the catalog rate; if the real rate differs we rebuild it.
	#decodedSampleRate = new Signal<number | undefined>(undefined);

	// Ordered discontinuity and endpoint state from the container consumer.
	#terminal = new Terminal();
	// The newest frame applied to it, which tells a hole from a rewind.
	#newest: Time.Micro | undefined;

	// Which subscription the ring's buffered samples came from. See #runDecoder.
	#handover = new Handover();

	// Where the last frame written to the ring ended. See CONTIGUOUS.
	#expected: Time.Micro | undefined;

	// The last Opus packet decoded: how long a frame of it is, and its TOC byte, which a lost one is concealed by.
	#opus: { frame: number; toc: number } | undefined;
	// Where the decoder's output has reached against the stamps of its input, to tell a gap by.
	#timeline = new Timeline();

	#retry = new Retry();

	// How long a sample takes from the worklet to the speaker, while audio plays. Sync delays the picture by it and
	// the ring plays that far ahead of the clock.
	#output = new Signal<Time.Milli | undefined>(undefined);
	// The same latency, also while the delay doesn't take it.
	#latency: Time.Milli | undefined;

	// Bumped to build the audio graph again: the watchdog found it wedged, or its output needs a deeper buffer.
	#rebuild = new Signal(0);

	// The device buffer the current graph asked for, in seconds, which the output may not have given it.
	#hinted = 0;

	#signals = new Effect();

	// The catalog fields that require a replacement subscription or decoder.
	readonly #identity: Computed<PlaybackIdentity | undefined>;

	// The decoder fields that require a new audio graph. Routing and metadata changes leave the
	// context, worklet, and ring alone.
	readonly #config: Computed<DecoderConfig | undefined>;

	constructor(props: DecoderProps) {
		this.in = {
			enabled: getter(props?.enabled ?? true),
		};

		this.source = props.source;
		this.sync = props.sync;
		this.#signals.cleanup(this.sync.register(this.source.out.jitter));
		this.#signals.cleanup(this.sync.registerOutput(this.#output));
		this.#signals.cleanup(
			this.sync.registerCushion(() => {
				const playhead = this.#out.timestamp.peek();
				const buffered = this.#out.buffered.peek();
				if (playhead === undefined || !this.in.enabled.peek()) return undefined;
				const end = buffered.at(-1)?.end;
				return end === undefined ? Time.Milli.zero : Time.Milli.sub(end, playhead);
			}),
		);
		this.#identity = this.#signals.computed((effect) => {
			const config = effect.get(this.source.out.config);
			return config ? playbackIdentity(config) : undefined;
		});
		this.#config = this.#signals.computed((effect) => {
			const config = effect.get(this.source.out.config);
			return config ? decoderConfig(config) : undefined;
		});

		this.#signals.run(this.#runWorklet.bind(this));
		this.#signals.run(this.#runEnabled.bind(this));
		this.#signals.run(this.#runLatency.bind(this));
		this.#signals.run(this.#runOutput.bind(this));
		this.#signals.run(this.#runUnderruns.bind(this));
		this.#signals.run(this.#runAlign.bind(this));
		this.#signals.run(this.#runDecoder.bind(this));
		this.#signals.run(this.#runWatchdog.bind(this));
	}

	// A player left in picture-in-picture came back to silence: the worklet's playhead had stopped
	// while the clock ran on and decoded audio queued behind it, and nothing recovered. A playhead
	// that stands still this long with more than a second queued ahead of it gets a new graph.
	#runWatchdog(effect: Effect): void {
		if (!effect.get(this.in.enabled)) return;
		if (effect.get(this.sync.out.instant)) return;

		let last: Time.Milli | undefined;
		let since: number | undefined;
		let rebuilt = Number.NEGATIVE_INFINITY;
		effect.interval(() => {
			const at = this.#out.timestamp.peek();
			const queued = at !== undefined && this.#out.buffered.peek().some((range) => range.end > at + WEDGED_QUEUE);
			if (at !== last || !queued) {
				last = at;
				since = undefined;
				return;
			}
			since ??= performance.now();
			if (performance.now() - since < WEDGED_FOR) return;

			since = undefined;
			const context = this.#out.context.peek();
			console.warn("audio: playhead wedged", { at, stalled: this.#out.stalled.peek(), context: context?.state });
			// A suspended or interrupted context only needs resuming; a running one that has stopped
			// pulling from the ring needs a new graph.
			if (context && context.state !== "running") {
				context.resume().catch(() => {});
				return;
			}
			if (performance.now() - rebuilt < REBUILD_EVERY) return;
			rebuilt = performance.now();
			this.#rebuild.update((n) => n + 1);
		}, 1000);
	}

	#runWorklet(effect: Effect): void {
		// It takes a second or so to initialize the AudioContext/AudioWorklet, so do it even if disabled.
		// This is less efficient for video-only playback but makes muting/unmuting instant.

		//const enabled = effect.get(this.enabled);
		//if (!enabled) return;

		const config = effect.get(this.#config);
		if (!config) return;
		effect.get(this.#rebuild);

		// Pre-build the graph at the catalog rate so warm-up starts before the first frame arrives. The
		// decoder's actual output rate is the source of truth (see #emit); if it differs, #emit sets
		// #decodedSampleRate, which re-runs this effect and rebuilds the graph at the real rate.
		const sampleRate = effect.get(this.#decodedSampleRate) ?? config.sampleRate;
		const channelCount = config.numberOfChannels;

		// Expose the rate the graph actually runs at.
		effect.set(this.#out.sampleRate, sampleRate);

		const hint = latencyHint(sampleRate);
		const context = new AudioContext({ latencyHint: hint, sampleRate });
		this.#hinted = typeof hint === "number" ? hint : 0;
		effect.set(this.#out.context, context);

		effect.cleanup(() => context.close());

		effect.spawn(async () => {
			// Register the AudioWorklet processor, racing the load against teardown. If teardown wins,
			// `loaded` is undefined and we bail before constructing the node: the module registration was
			// abandoned, so building against its name would throw. Gate on the race result, not
			// `context.state`, because `AudioContext.close()` only flips `.state` to "closed" synchronously
			// on Chrome (Firefox/Safari report "suspended").
			const loaded = await effect.race(context.audioWorklet.addModule(RenderWorklet).then(() => true));
			if (!loaded) return;

			// Create the worklet node. outputChannelCount must be set explicitly
			// so the process() callback receives a matching channel layout.
			// Firefox defaults differently than Chrome otherwise.
			const worklet = new AudioWorkletNode(context, "render", {
				channelCount,
				channelCountMode: "explicit",
				outputChannelCount: [channelCount],
			});
			effect.cleanup(() => worklet.disconnect());

			// Initial ring depth in samples.
			const delay = this.sync.out.delay.peek();
			const latencySamples = ringSamples(sampleRate, delay);
			const buffered = this.sync.out.buffered.peek();

			// Let the factory pick the best transport (SharedArrayBuffer or postMessage).
			const ring = createAudioBuffer(worklet, channelCount, sampleRate, latencySamples, buffered);
			this.#ring = ring;
			effect.cleanup(() => {
				ring.close();
				this.#ring = undefined;
			});

			// Mirror ring state (timestamp/stalled) onto our public signals.
			effect.run((inner) => {
				const ts = Time.Milli.fromMicro(inner.get(ring.timestamp));
				this.#out.timestamp.set(ts);
				this.#trimDecodeBuffered(ts);
			});
			effect.run((inner) => {
				this.#out.stalled.set(inner.get(ring.stalled));
			});

			effect.set(this.#out.root, worklet);
		});
	}

	#runEnabled(effect: Effect): void {
		const enabled = effect.get(this.in.enabled);
		if (!enabled) return;
		if (effect.get(this.sync.out.instant)) {
			this.reset();
			return;
		}

		const context = effect.get(this.#out.context);
		if (!context) return;

		// The context is built at page load (see #runWorklet), before any user gesture, so it
		// must be started from a real interaction.
		Util.Gesture.unlock(effect, context);

		// NOTE: You should disconnect/reconnect the worklet to save power when disabled.
	}

	#runLatency(effect: Effect): void {
		// Gate on the worklet signal so this effect re-runs once the ring is created.
		const worklet = effect.get(this.#out.root);
		if (!worklet) return;

		const ring = this.#ring;
		if (!ring) return;

		// Live, this only sets where a stalled ring starts again; `#runAlign` keeps audio in step with
		// video. Buffered, a rise parks playback until the ring refills to the new floor.
		const ahead = Time.Milli.sub(
			effect.get(this.#output) ?? Time.Milli.zero,
			effect.get(this.sync.out.presentation),
		);
		// The debt a stall left is audio held up behind the clock, which the ring plays through rather than skips.
		const latency = Time.Milli.add(effect.get(this.sync.out.delay), effect.get(this.sync.out.debt));
		ring.setLatency(ringSamples(ring.rate, Time.Milli.sub(latency, ahead)));
	}

	#runOutput(effect: Effect): void {
		const context = effect.get(this.#out.context);
		if (!context) return;
		// Not gated on `enabled`: muting would move the picture by the whole device latency. A numeric delay is fixed,
		// so it has nothing to give the device.
		const given =
			typeof effect.get(this.sync.in.delay) !== "number" &&
			!effect.get(this.sync.out.instant) &&
			!effect.get(this.sync.out.buffered);

		const readings: number[] = [];
		const read = () => {
			// Safari has no outputLatency; baseLatency is the worklet's own share either way.
			readings.push(((context.outputLatency || 0) + (context.baseLatency || 0)) * 1000);
			if (readings.length > OUTPUT_READINGS) readings.shift();
			const latency = Time.Milli(median(readings));
			const current = this.#latency;
			if (current === undefined || Math.abs(latency - current) >= OUTPUT_STEP) this.#latency = latency;
			if (given) this.#output.set(this.#latency);
		};
		read();
		effect.interval(read, OUTPUT_POLL);
		effect.cleanup(() => {
			this.#latency = undefined;
			this.#output.set(undefined);
		});
	}

	// An output that keeps running dry is rebuilt with a deeper buffer: half a second of silence, against holes and a
	// clock that slips for as long as it plays. Only in Chrome, the one browser that counts the holes and the one its
	// output timestamps were measured in; the ring can't tell, since it was never asked for the samples.
	#runUnderruns(effect: Effect): void {
		const context = effect.get(this.#out.context);
		if (!context || pinnedBuffer() !== undefined) return;

		const underruns = new Underruns();
		effect.interval(() => {
			const stats = (context as AudioContext & { playbackStats?: PlaybackStats }).playbackStats;
			if (!stats || context.state !== "running") return;

			// How far the output's clock trails the wall clock, which grows by each hole it plays. A quantum that ran
			// long leaves a timestamp in the future, which says nothing.
			const { contextTime, performanceTime } = context.getOutputTimestamp();
			const lost =
				contextTime !== undefined && performanceTime && performanceTime <= performance.now()
					? performanceTime - contextTime * 1000
					: undefined;
			const latency = (context.outputLatency || 0) * 1000;
			if (!underruns.check(context.currentTime, stats.underrunEvents, lost, latency)) return;

			// Deeper than it asked for as well as than it got: an output that ignores the hint isn't asked twice.
			const depth = Math.max(context.baseLatency, this.#hinted);
			const deeper = DEEPER.find((buffer) => buffer > depth + PERIOD_MARGIN);
			if (deeper === undefined) return;
			const from = Math.round(context.baseLatency * 1000);
			console.warn(`audio: output keeps underrunning with a ${from}ms buffer, trying ${deeper * 1000}ms`);
			deepened = Math.max(deepened, deeper);
			this.#rebuild.update((n) => n + 1);
		}, UNDERRUN_POLL);
	}

	// The ring plays at a depth behind the newest audio received, while the picture keeps to the clock, which runs
	// from the earliest anything ever arrived. Audio arriving later than video, a rise of the adaptive delay, or an
	// underrun all leave the two apart, so the playhead is brought back to the clock whenever it strays.
	#runAlign(effect: Effect): void {
		const root = effect.get(this.#out.root);
		const context = effect.get(this.#out.context);
		if (!root || !context || !effect.get(this.in.enabled) || effect.get(this.sync.out.instant)) return;
		if (effect.get(this.sync.out.buffered)) return;

		// Where the playhead was at the last alignment it was known at, and what the ring had played off the debt.
		let last: Time.Micro | undefined;
		let gained: number | undefined;
		let aligning = false;
		// How far the wall clock is ahead of the context's, in ms, at the last alignments.
		const offsets: number[] = [];
		const align = () => {
			const ring = this.#ring;
			if (!ring || context.state !== "running" || aligning) return;
			aligning = true;
			try {
				step(ring);
			} finally {
				aligning = false;
			}
		};
		const step = (ring: AudioBuffer) => {
			// The clock keeps to what the ring actually played off, which may be less than it asked for.
			const now = ring.gained();
			this.sync.pay(
				now === undefined || gained === undefined ? undefined : (1000 * ((now - gained) | 0)) / ring.rate,
			);
			gained = now;

			// Unknown, the playhead is left where it is: aligned on a guess, the ring would skip or hold on it. Where it
			// was last known stays, or the first alignment after would take it for one that isn't moving and skip.
			offsets.push(performance.now() - context.currentTime * 1000);
			if (offsets.length > CLOCK_READINGS) offsets.shift();

			const head = ring.playhead(context);
			if (head === undefined) return;
			const first = last === undefined;
			const moving = last !== undefined && head.timestamp > last;
			last = head.timestamp;

			const heard = head.at * 1000 + median(offsets) + (this.#latency ?? 0);
			const target = () => {
				const goal = this.sync.goalIn(heard - performance.now() - this.sync.out.presentation.peek());
				return goal === undefined ? undefined : Time.Micro.fromMilli(goal);
			};
			let at = target();
			if (at === undefined) return;
			// The first reading can't say whether the playhead moves, and a stray not known to be one that can be played
			// off is skipped or held. A small one waits for the second; a large one is the ring starting somewhere else.
			if (first && Math.abs(at - head.timestamp) <= NUDGE * 1000) return;
			const rate = this.sync.out.rate.peek();
			// A stretch reads up to a frame past what it has played, which a tight tolerance would correct as drift.
			const tolerance =
				Math.abs(rate - 1) > STRETCH_ABOVE ? ((ALIGN_TOLERANCE * 2) as Time.Micro) : ALIGN_TOLERANCE;
			// Audio that fell behind is a stall the clock waits out, rather than one the ring skips, which is heard. Only
			// once it plays again: through the gap the ring can't skip past what it holds, and an output that stopped
			// rendering, which the wedge check rebuilds, would otherwise hold the picture back with it.
			// Audio that got ahead plays slow until the clock meets it, where that is allowed, rather than hold in silence.
			if (moving && at - head.timestamp > tolerance) {
				this.sync.owe(Time.Milli.fromMicro((at - head.timestamp) as Time.Micro));
				at = target();
				if (at === undefined) return;
			} else if (moving && head.timestamp - at > tolerance) {
				this.sync.lead(Time.Milli.fromMicro((head.timestamp - at) as Time.Micro));
				at = target();
				if (at === undefined) return;
			}
			ring.align(at, tolerance, head.at, this.sync.out.rate.peek());
		};
		effect.interval(align, ALIGN_EVERY);
		// What is heard is the clock the picture keeps to; the goal above is only where the audio is steered.
		effect.cleanup(
			this.sync.registerMaster(() => {
				const ring = this.#ring;
				if (!ring || context.state !== "running") return undefined;
				const speaker = this.#speaker(context);
				const heard = speaker === undefined ? undefined : ring.rendered(speaker);
				if (heard === undefined) return undefined;
				// A frame takes the presentation latency to reach the screen, while what's heard moves on.
				const ahead = this.sync.out.presentation.peek() * this.sync.clockRate;
				return Time.Milli(Time.Milli.fromMicro(heard) + ahead);
			}),
		);
		// A new rate is taken up at once: at the old one the playhead would drift past the tolerance before the next.
		effect.cleanup(this.sync.out.rate.changed(align));
	}

	/**
	 * The context time of the sample at the speaker right now, or undefined when the output can't say. `getOutputTimestamp`
	 * says which it was at `performanceTime`, on the device's clock from there; Firefox's `performanceTime` is the output
	 * latency early (WebAudio/web-audio-api#2461), though its `contextTime` is right.
	 */
	#speaker(context: AudioContext): number | undefined {
		const output = context.getOutputTimestamp?.();
		if (output?.performanceTime && output.contextTime !== undefined) {
			const at = output.performanceTime + (FIREFOX ? (context.outputLatency || 0) * 1000 : 0);
			const since = performance.now() - at;
			if (Math.abs(since) > OUTPUT_STALE) return undefined;
			return output.contextTime + Math.max(0, since) / 1000;
		}
		return context.currentTime - (this.#latency ?? 0) / 1000;
	}

	#runDecoder(effect: Effect): void {
		effect.get(this.#retry.count);
		const enabled = effect.get(this.in.enabled);
		if (!enabled) return;
		if (effect.get(this.sync.out.instant)) return;

		const broadcast = effect.get(this.source.in.broadcast);
		if (!broadcast) return;

		const track = effect.get(this.source.out.track);
		if (!track) return;

		const identity = effect.get(this.#identity);
		if (!identity) return;

		const config = identity.decoder;

		// Honor a per-rendition `broadcast` override: subscribe on the resolved source
		// broadcast instead of the catalog's own broadcast.
		const active = broadcast.relativeBroadcast(effect, identity.broadcast);
		if (!active) return;

		// The ring outlives this effect (it's keyed on the sample rate and channel count), so a
		// replacement subscription (a rendition swap, a republished broadcast, a reconnect) inherits
		// whatever its predecessor decoded. Samples are timestamp indexed, so the replacement
		// overwrites the slots it lands on, but a publisher writing ahead of real-time leaves seconds
		// of tail beyond them. Drop that once the replacement's first frame says where it starts.
		this.#handover.opened();
		this.#opus = undefined;

		const sub = subscribeMedia(effect, {
			broadcast: active,
			track,
			priority: Catalog.PRIORITY.audio,
			// The backlog, like the consumers below: a group cut at the delay loses the frames a stall held up, which
			// catch-up is there to play through.
			maxAge: this.sync.out.backlog,
		});
		if (!sub) return;

		if (config.container.kind === "cmaf") {
			this.#runCmafDecoder(effect, sub, config);
		} else {
			this.#runLegacyDecoder(effect, sub, config);
		}
	}

	#runLegacyDecoder(effect: Effect, sub: Moq.Track.Subscriber, config: DecoderConfig): void {
		const preSkip =
			config.codec === "opus" && config.description ? Util.Opus.preSkip(Util.Hex.toBytes(config.description)) : 0;
		this.#terminal.clear(preSkip);
		this.#newest = undefined;
		const format =
			config.container.kind === "loc" ? new Container.Loc.Format("audio") : new Container.Legacy.Format(config);
		// Create consumer with slightly less latency than the render worklet to avoid underflowing.
		// TODO include JITTER_UNDERHEAD
		const consumer = new Container.Consumer(sub, {
			format,
			maxAge: this.sync.out.backlog,
			patience: this.sync.out.patience,
		});
		effect.cleanup(() => consumer.close());

		// Combine network jitter buffer with decode buffer
		effect.run((inner) => {
			const network = inner.get(consumer.buffered);
			const decode = inner.get(this.#decodeBuffered);
			this.#out.buffered.update(() => Container.mergeBufferedRanges(network, decode));
		});

		effect.spawn(async () => {
			const loaded = await Util.Libav.polyfill();
			if (!loaded) return; // cancelled

			const warmup = new Warmup(LEGACY_WARMUP_CALLBACKS);

			const decoder = new AudioDecoder({
				output: (data) => {
					const decoded = this.#terminal.span(data);
					if (warmup.drop()) {
						// Drop initial callbacks to prime the decoder.
						data.close();
						return;
					}
					this.#emit(data, decoded);
				},
				error: (error) => console.error("audio decoder error", error),
			});
			effect.cleanup(() => {
				if (decoder.state !== "closed") decoder.close();
			});

			// Opus in CMAF uses raw packets; dOps is not a valid OGG Identification Header.
			const description =
				config.codec === "opus"
					? undefined
					: config.description
						? Util.Hex.toBytes(config.description)
						: undefined;
			const decoderConfig: AudioDecoderConfig = {
				codec: config.codec,
				sampleRate: config.sampleRate,
				numberOfChannels: config.numberOfChannels,
				description,
			};
			decoder.configure(decoderConfig);

			const order = this.#order();
			let discontinuity: number | undefined;
			for (;;) {
				const next = await nextMedia(consumer);
				// The track ending, a marker, or a discontinuity cuts a held head short. A group merely
				// completing does not.
				if (
					next === undefined ||
					next.end !== undefined ||
					next.discontinuity !== (discontinuity ?? next.discontinuity)
				) {
					if (!(await this.#play(effect, decoder, decoderConfig, order, order.flush()))) break;
				}
				if (!next) break;
				discontinuity = next.discontinuity;
				if (next.frame === undefined || next.end !== undefined) {
					if (this.#onNext(next)) {
						decoder.reset();
						decoder.configure(decoderConfig);
						order.reset();
					}
					continue;
				}
				const { frame } = next;

				// Mark that we received this frame right now.
				const timestamp = Time.Milli.fromMicro(frame.timestamp as Time.Micro);
				this.sync.received(timestamp, "audio");
				this.#retry.ok();

				this.#out.stats.update((stats) => ({
					bytesReceived: (stats?.bytesReceived ?? 0) + frame.payload.byteLength,
				}));

				if (!(await this.#play(effect, decoder, decoderConfig, order, order.push({ ...next, frame })))) break;
			}
			this.#retry.schedule(effect, "audio");
		});
	}

	#runCmafDecoder(effect: Effect, sub: Moq.Track.Subscriber, config: DecoderConfig): void {
		if (config.container.kind !== "cmaf") return; // just to help typescript

		const initSegment = base64ToBytes(config.container.init);
		const init = Container.Cmaf.decodeInitSegment(initSegment);
		const opusDescription = config.description ? Util.Hex.toBytes(config.description) : init.description;
		const preSkip = config.codec === "opus" && opusDescription ? Util.Opus.preSkip(opusDescription) : 0;
		this.#terminal.clear(preSkip);
		this.#newest = undefined;
		// Opus in CMAF uses raw packets (not OGG-wrapped), so description must be omitted.
		// The dOps box from the init segment is not a valid OGG Identification Header.
		const description =
			config.codec === "opus"
				? undefined
				: config.description
					? Util.Hex.toBytes(config.description)
					: init.description;

		const consumer = new Container.Consumer(sub, {
			format: new Container.Cmaf.Format(init),
			maxAge: this.sync.out.backlog,
			patience: this.sync.out.patience,
		});
		effect.cleanup(() => consumer.close());

		// Combine network jitter buffer with decode buffer
		effect.run((inner) => {
			const network = inner.get(consumer.buffered);
			const decode = inner.get(this.#decodeBuffered);
			this.#out.buffered.update(() => Container.mergeBufferedRanges(network, decode));
		});

		effect.spawn(async () => {
			const loaded = await Util.Libav.polyfill();
			if (!loaded) return; // cancelled

			const decoder = new AudioDecoder({
				output: (data) => this.#emit(data),
				error: (error) => console.error("audio decoder error", error),
			});
			effect.cleanup(() => {
				if (decoder.state !== "closed") decoder.close();
			});

			// Configure decoder with description from catalog
			const decoderConfig: AudioDecoderConfig = {
				codec: config.codec,
				sampleRate: config.sampleRate,
				numberOfChannels: config.numberOfChannels,
				description,
			};
			decoder.configure(decoderConfig);

			const order = this.#order();
			let discontinuity: number | undefined;
			for (;;) {
				const next = await nextMedia(consumer);
				// The track ending, a marker, or a discontinuity cuts a held head short. A group merely
				// completing does not.
				if (
					next === undefined ||
					next.end !== undefined ||
					next.discontinuity !== (discontinuity ?? next.discontinuity)
				) {
					if (!(await this.#play(effect, decoder, decoderConfig, order, order.flush()))) break;
				}
				if (!next) break;
				discontinuity = next.discontinuity;
				if (next.frame === undefined) {
					// Reset and re-anchor before decoding the first frame of a new codec epoch.
					if (this.#onNext(next)) {
						decoder.reset();
						decoder.configure(decoderConfig);
						order.reset();
					}
					continue;
				}
				const { frame } = next;

				const timestamp = Time.Milli.fromMicro(frame.timestamp);
				this.sync.received(timestamp, "audio");
				this.#retry.ok();

				this.#out.stats.update((stats) => ({
					bytesReceived: (stats?.bytesReceived ?? 0) + frame.payload.byteLength,
				}));

				if (!(await this.#play(effect, decoder, decoderConfig, order, order.push({ ...next, frame })))) break;
			}
			this.#retry.schedule(effect, "audio");
		});
	}

	// A buffered subscription holds its head until it runs past the floor, which playback waits for
	// anyway, or spans the window the relay serves.
	#order(): Order<FrameNext> {
		if (!this.sync.out.buffered.peek()) return new Order(undefined);
		return new Order(() => ({
			floor: Time.Micro.fromMilli(this.sync.out.delay.peek()),
			maxDelay: Time.Micro.fromMilli(this.sync.out.maxAge.peek()),
		}));
	}

	// Decode released frames, resetting the decoder before the first frame of a new codec epoch and
	// only then dropping one that is out of order. The terminal sees them in decode order, so it
	// anchors on the oldest. Reports whether to keep going.
	async #play(
		effect: Effect,
		decoder: AudioDecoder,
		config: AudioDecoderConfig,
		order: Order<FrameNext>,
		reads: FrameNext[],
	): Promise<boolean> {
		for (const next of reads) {
			if (this.#onNext(next)) {
				decoder.reset();
				decoder.configure(config);
				order.reset();
			}
			if (!order.admit(next)) continue;
			const { frame } = next;

			const duration = packetDuration(config, frame.payload);
			const opus = config.codec === "opus" ? this.#opus?.frame : undefined;
			const before = this.#timeline.next(frame.timestamp, duration, opus);
			if (before.restart) {
				decoder.reset();
				decoder.configure(config);
				this.#opus = undefined;
				this.#expected = undefined;
			}

			// Backpressure: in buffered mode this holds the encoded frame until the playhead nears
			// it, keeping the lookahead above the floor as Opus instead of decoded PCM. No-op live.
			await this.#ring?.wait(frame.timestamp as Time.Micro, effect.abort);

			// A fatal decode error closes the decoder, so decoding again throws InvalidStateError out
			// of the loop. Stop instead: the error callback already reported the real failure.
			if (decoder.state === "closed") return false;
			if (config.codec === "opus") this.#conceal(decoder, frame, before);
			decoder.decode(
				// Every AAC and Opus packet decodes on its own, and Firefox refuses a "delta" as the first chunk after
				// a reset, which a gap starts.
				new EncodedAudioChunk({
					type: "key",
					data: frame.payload,
					timestamp: frame.timestamp,
				}),
			);
		}
		return true;
	}

	// Hand the decoder a lost frame for each one missing before `frame` (see `CONCEAL_MAX`).
	#conceal(decoder: AudioDecoder, frame: { payload: Uint8Array }, before: Before): void {
		const last = this.#opus;
		for (let lost = 0; last && lost < before.conceal; lost++) {
			const timestamp = before.from + lost * last.frame;
			decoder.decode(new EncodedAudioChunk({ type: "key", timestamp, data: new Uint8Array([last.toc & 0xfc]) }));
		}
		const frames = opusFrames(frame.payload);
		this.#opus = frames && { frame: frames.frame, toc: frame.payload[0] };
	}

	#emit(sample: AudioData, decoded: DecodedSpan = this.#terminal.span(sample)) {
		const { frameOffset, frames } = decoded;
		let { timestamp } = decoded;
		const expected = this.#expected;
		if (expected !== undefined && Math.abs(timestamp - expected) <= CONTIGUOUS) timestamp = expected;
		const timestampMilli = Time.Milli.fromMicro(timestamp);
		if (frames === 0) {
			sample.close();
			return;
		}

		const ring = this.#ring;
		if (!ring) {
			// We're probably in the process of closing.
			sample.close();
			return;
		}

		// sample.sampleRate is the source of truth, and it can differ from the rate we pre-built the
		// graph against (Opus decodes to 48kHz on Chrome/Firefox but to the configured rate on Safari).
		// If they disagree, rebuild the graph at the real rate and drop this frame; the ring being torn
		// down can't accept it, and the next frame lands in the correctly-rated ring.
		if (sample.sampleRate !== ring.rate) {
			this.#decodedSampleRate.set(sample.sampleRate);
			sample.close();
			return;
		}

		// Calculate end time from sample duration
		const durationMicro = ((frames / sample.sampleRate) * 1_000_000) as Time.Micro;
		this.#expected = (timestamp + durationMicro) as Time.Micro;
		const durationMilli = Time.Milli.fromMicro(durationMicro);
		const end = Time.Milli.add(timestampMilli, durationMilli);

		// A new subscription has taken over the timeline: drop the previous one's write-ahead tail
		// rather than letting it play out after this frame. See #runDecoder.
		if (this.#handover.takeover()) {
			ring.truncate(timestamp);
			this.#truncateDecodeBuffered(timestampMilli);
		}

		// Add to decode buffer
		this.#addDecodeBuffered(timestampMilli, end);

		// Firefox's Opus decoder sometimes outputs more channels than requested
		// (e.g. 6 for stereo). Clamp to the ring's channel count.
		const channels = Math.min(sample.numberOfChannels, ring.channels);
		const channelData: Float32Array[] = [];
		for (let channel = 0; channel < channels; channel++) {
			const data = new Float32Array(frames);
			sample.copyTo(data, { format: "f32-planar", planeIndex: channel, frameOffset, frameCount: frames });
			channelData.push(data);
		}

		// Hand off to the ring. Shared transport writes directly; post transport
		// transfers the ArrayBuffers.
		ring.insert(timestamp, channelData);

		sample.close();
	}

	#addDecodeBuffered(start: Time.Milli, end: Time.Milli): void {
		if (start > end) return;

		this.#decodeBuffered.mutate((current) => {
			for (const range of current) {
				// Extend range if new sample overlaps or is adjacent (1ms tolerance for float precision)
				if (start <= range.end + 1 && end >= range.start) {
					range.start = Time.Milli.min(range.start, start);
					range.end = Time.Milli.max(range.end, end);
					return;
				}
			}

			current.push({ start, end });
			current.sort((a, b) => a.start - b.start);
		});
	}

	// Drop reported decode ranges at or after `timestamp`, mirroring a ring truncation.
	#truncateDecodeBuffered(timestamp: Time.Milli): void {
		this.#decodeBuffered.mutate((current) => {
			while (current.length > 0 && current[current.length - 1].start >= timestamp) current.pop();
			const last = current[current.length - 1];
			if (last && last.end > timestamp) last.end = timestamp;
		});
	}

	#trimDecodeBuffered(timestamp: Time.Milli): void {
		this.#decodeBuffered.mutate((current) => {
			while (current.length > 0) {
				if (current[0].end >= timestamp) {
					current[0].start = Time.Milli.max(current[0].start, timestamp);
					break;
				}
				current.shift();
			}
		});
	}

	// Flush the audio buffer and re-stall, re-anchoring playback to the next frame.
	// Use in buffered mode at an utterance boundary (see Sync.reset).
	reset(): void {
		this.#ring?.reset();
		this.#expected = undefined;
		this.#opus = undefined;
		this.#timeline.reset();
	}

	// Apply ordered container metadata before handling the result. An endpoint that also
	// starts a new epoch must survive the reset so its following drain is trimmed.
	#onNext(next: {
		discontinuity: number;
		group: number;
		end?: Time.Micro;
		frame?: { timestamp: Time.Micro };
	}): boolean {
		const timestamp = next.frame?.timestamp;
		if (next.discontinuity !== this.#terminal.discontinuity && !this.sync.out.buffered.peek()) {
			// Live, the count also rises for a hole the consumer skipped, which the timeline runs on past: what is
			// buffered from before it still plays, where a reset would drop it and go silent for the whole delay.
			// Which it is shows on the next frame.
			if (timestamp === undefined) next = { ...next, discontinuity: this.#terminal.discontinuity };
			else if (this.#newest !== undefined && timestamp > this.#newest) {
				this.#terminal.carry(next.discontinuity);
				this.sync.missed(Time.Milli.fromMicro((timestamp - this.#newest) as Time.Micro));
			}
		}
		const reset = this.#terminal.update(next);
		if (timestamp !== undefined) this.#newest = timestamp;
		if (!reset) return false;
		this.#ring?.reset();
		this.#expected = undefined;
		this.#opus = undefined;
		this.#timeline.reset();
		this.sync.reset();
		return true;
	}

	close() {
		this.#signals.close();
	}

	// Whether the WebCodecs audio decoder can play this config.
	static supported = supported;
}

async function supported(config: Catalog.AudioConfig): Promise<boolean> {
	if (!Catalog.containerSupported(config.container)) {
		// `kind` is the literal "unknown" tag; the container the publisher actually named is in `raw`.
		const kind = config.container.kind === "unknown" ? config.container.raw.kind : config.container.kind;
		console.warn(`audio: ignoring rendition with unknown container: ${kind}`);
		return false;
	}

	// Opus only runs at its native rates, so a catalog advertising anything else is wrong and Safari
	// refuses to decode it. Warn rather than reject: Chrome and Firefox ignore the configured rate and
	// play these streams fine, so rejecting would silence them for a publisher they handle today.
	if (config.codec === "opus" && !Util.Opus.supportsRate(config.sampleRate)) {
		console.warn(`audio: opus advertised at ${config.sampleRate}Hz, which some browsers cannot decode`);
	}

	// Opus in CMAF uses raw packets; dOps is not a valid OGG Identification Header.
	let description: Uint8Array | undefined;
	if (config.codec !== "opus") {
		if (config.description) {
			description = Util.Hex.toBytes(config.description);
		} else if (config.container.kind === "cmaf") {
			try {
				description = Container.Cmaf.decodeInitSegment(base64ToBytes(config.container.init)).description;
			} catch (err) {
				// A malformed init segment means we can't extract the codec
				// description, so we can't probe support reliably. Reject the
				// track rather than letting isConfigSupported pass on a
				// description-less config and then having decode() fail later.
				console.warn(`audio: malformed CMAF init segment for codec ${config.codec}`, err);
				return false;
			}
		}
	}
	const res = await AudioDecoder.isConfigSupported({
		...config,
		description,
	});
	return res.supported ?? false;
}
