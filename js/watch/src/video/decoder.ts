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

import type { Sync } from "../sync";
import {
	type DecoderConfig,
	decoderConfigKey,
	type PlaybackIdentity,
	playbackIdentity,
	supportCacheKey,
} from "./config";
import { ElementDecoder, type FrameDecoder, fragments } from "./element-decoder";
import { caughtUp, renditionJitter, switchJitter } from "./playhead";
import { rotateVideoDimensions } from "./presentation";
import type { Source } from "./source";

// An element decodes ahead of its playhead, and one that runs short of frames to decode stalls: H.264 at 4K, with
// B-frames and a threaded decoder, needs most of a second buffered where 300 ms does for AV1. Each time one falls
// behind, playback moves this much further from the live edge, up to the most.
const ELEMENT_LEAD_STEP = Time.Milli(350);
const ELEMENT_LEAD_MAX = Time.Milli(1050);
// A lead that has gone this long without the element falling behind comes down a step, a small one since each is a
// skip in the audio. One that has to go back up this soon after came down too far: it stays a margin above that from
// then, since the lead that starved had held for a while first, and it holds twice as long.
const ELEMENT_LEAD_EASE = Time.Milli(50);
const ELEMENT_LEAD_HOLD = 30_000;
const ELEMENT_LEAD_HOLD_MAX = 480_000;
const ELEMENT_LEAD_RELAPSE = 60_000;
const ELEMENT_LEAD_MARGIN = Time.Milli(150);

// The amount of time to wait before considering the video to be buffering.
const BUFFERING = Time.Milli(500);

// How long a new rendition gets to catch up to the one it replaces before it skips its backlog.
const CATCH_UP = Time.Milli(3000);

// How far behind the playhead decoded frames may fall before the decoder counts as not keeping up, and how long
// they must stay that far behind without closing the gap. A track starts from its group's keyframe, so its first
// frames come out late too, but a decoder faster than real time catches up on them.
const LAG = Time.Milli(1000);
const LAG_FOR = Time.Milli(1000);

// Video this far behind the playhead is behind the audio too. A decoder about as fast as real time never works off
// the backlog it joined with, and one slower than real time falls further behind every group, so one that stays this
// far behind for `DRIFT_FOR`, and won't close the gap within twice that, jumps to the next group's keyframe as it
// comes due: fed to an emptied decoder, it comes out on time. Skipping there and then would leave nothing to show
// until that keyframe, up to a whole group later; a group too long to wait out is `LAG`'s.
const DRIFT = Time.Milli(150);
const DRIFT_FOR = Time.Milli(1000);
// A drift jump that comes again this soon after the last is a decoder that can't keep up rather than a backlog it
// joined with, so it counts as `lagged` too, which an owner adapting by decode speed steps down on.
const DRIFT_REPEAT = Time.Milli(30000);

// Encoded frames go to the decoder a learned lead ahead of their time rather than as they arrive. Fed at once, the
// delay's worth of decoded frames (half a second, 30 at 60 fps, 400 MB at 4K) waits on the clock, and a hardware
// decoder that draws its pictures from a fixed pool runs short of them and slows down. The lead is the most any
// frame of the last `LEAD_WINDOW` needed to leave the decoder `SLACK` ahead of its time, which covers its pipeline
// depth, its reordering (a B-frame queued behind a later picture goes in with less than the lead) and its slow
// moments. It's measured in wall time from feed to output, since the clock moves while it settles, and only from
// frames the decoder took in at once, with nothing in its queue: one fed behind a queue (the group a subscription
// starts with, a settling clock releasing frames faster than real time, a decoder falling behind) waits for the frames
// ahead of it, and learning that wait would feed more frames at once and queue them longer still. The first frame
// after a reset pays for setting the decoder up, so it doesn't count either. A frame that waited for its time and went
// in late, behind a busy main thread, adds how late: that's time the decoder didn't get, which a longer lead gives.
const SLACK = Time.Milli(50);
const MIN_LEAD = Time.Milli(100);
const MAX_LEAD = Time.Milli(1000);
const LEAD_WINDOW = Time.Milli(3000);
// The longest a held frame waits before looking at the clock again, which a rewind or a jump moves.
const FEED_RECHECK = Time.Milli(50);

export type DecoderInput = {
	/** Whether to download the video track. Defaults to true; the parent may wire it from the renderer's output. */
	enabled: Getter<boolean>;
};

/** Constructor properties for {@link Decoder}. */
export type DecoderProps = Inputs<DecoderInput> & {
	/** Rendition selector supplying encoded video. */
	source: Source;
	/** Shared playback clock. */
	sync: Sync;
};

/** Cumulative video statistics since the decoder started. */
export interface Stats {
	/** Number of decoded frames. */
	frameCount: number;

	/** Number of encoded bytes received. */
	bytesReceived: number;
}

/** Cumulative counts of the frames the decoder dropped, by why. */
export interface Dropped {
	/** Decoded after a newer frame was already shown. */
	late: number;

	/** Decoded a second or more behind the playhead, which skipped the rest of the group. */
	behind: number;

	/** Decoded far enough behind the audio, for long enough, that the rest of the group was skipped. */
	drift: number;

	/** Never decoded: the rest of a group a skip passed over, or held by the decoder when it was flushed. */
	skipped: number;
}

type DecoderOutput = {
	// The current frame to render.
	frame: Signal<VideoFrame | undefined>;

	// The timestamp of the current frame.
	timestamp: Signal<Time.Milli | undefined>;

	// The display size of the video in pixels, ideally sourced from the catalog.
	display: Signal<{ width: number; height: number } | undefined>;

	stalled: Signal<boolean>;
	stats: Signal<Stats | undefined>;

	// How many times a rendition dropped its backlog because it decodes slower than real time.
	lagged: Signal<number>;

	dropped: Signal<Dropped>;

	// The active rendition's frames given to the decoder and not out of it yet, and those decoded and waiting for
	// their time.
	decoding: Signal<number>;
	held: Signal<number>;

	// The rendition delay Sync must cover while switching tracks.
	jitter: Signal<Time.Milli | undefined>;

	// Combined buffered ranges (network jitter + decode buffer)
	buffered: Signal<Container.BufferedRanges>;

	// The element that shows the picture while the browser plays the stream itself (see `preferElement`), in place
	// of `frame`, whose frames are then placeholders that only carry the timing.
	element: Signal<HTMLVideoElement | undefined>;
};

/** Downloads video from a track and decodes it into {@link VideoFrame}s with WebCodecs. */
export class Decoder {
	readonly in: Readonlys<DecoderInput>;
	readonly source: Source;
	readonly sync: Sync;

	readonly #out: DecoderOutput = {
		frame: new Signal<VideoFrame | undefined>(undefined),
		timestamp: new Signal<Time.Milli | undefined>(undefined),
		display: new Signal<{ width: number; height: number } | undefined>(undefined),
		stalled: new Signal<boolean>(false),
		stats: new Signal<Stats | undefined>(undefined),
		lagged: new Signal<number>(0),
		dropped: new Signal<Dropped>({ late: 0, behind: 0, drift: 0, skipped: 0 }),
		decoding: new Signal<number>(0),
		held: new Signal<number>(0),
		jitter: new Signal<Time.Milli | undefined>(undefined),
		buffered: new Signal<Container.BufferedRanges>([]),
		element: new Signal<HTMLVideoElement | undefined>(undefined),
	};
	readonly out = readonlys(this.#out);

	// Whether renditions play through an element, and whether one failed to, which rules it out for good.
	#viaElement = new Signal(false);
	#elementFailed = false;
	#elementLead = new Signal<Time.Milli>(Time.Milli.zero);
	#elementLags = new Signal(0);
	#elementHold = ELEMENT_LEAD_HOLD;
	#elementFloor = Time.Milli.zero;
	#elementEasedAt = Number.NEGATIVE_INFINITY;
	// The track whose element is showing, which outlives the track so a paused picture stays up.
	#shown: DecoderTrack | undefined;
	#showing = 0;

	// The current track running, held so we can cancel it when the new track is ready.
	#active = new Signal<DecoderTrack | undefined>(undefined);
	// The rendition preparing to replace the active one, with the catalog of the broadcast it
	// subscribed to. One value so a later source that reuses the track name still notifies:
	// the name alone would compare equal, and the jitter effect would keep the previous catalog.
	#pending = new Signal<{ track: string; catalog: Getter<Catalog.Root | undefined> } | undefined>(undefined);
	readonly #selection: Computed<{ track: string; identity: PlaybackIdentity } | undefined>;

	#signals = new Effect();

	#clearCurrentFrame(): void {
		this.#out.frame.update((prev) => {
			prev?.close();
			return undefined;
		});
		this.#out.timestamp.set(undefined);
	}

	constructor(props: DecoderProps) {
		this.in = {
			enabled: getter(props?.enabled ?? true),
		};

		this.source = props.source;
		this.sync = props.sync;
		this.#signals.cleanup(this.sync.register(this.out.jitter));
		this.#selection = this.#signals.computed((effect) => {
			const track = effect.get(this.source.out.track);
			const config = effect.get(this.source.out.config);
			if (track === undefined || config === undefined) return undefined;
			// The source sets the track and then its config, each on a microtask of its own: in between, the new
			// name would subscribe with the old rendition's codec.
			if (effect.get(this.source.out.available)[track] !== config) return this.#selection?.peek();
			return { track, identity: playbackIdentity(config) };
		});

		this.#signals.run(this.#runJitter.bind(this));
		this.#signals.run(this.#runElementLead.bind(this));
		this.#signals.run(this.#runPending.bind(this));
		this.#signals.run(this.#runActive.bind(this));
		this.#signals.run(this.#runDisplay.bind(this));
		this.#signals.run(this.#runBuffering.bind(this));
	}

	/**
	 * Play through a `<video>` element with Media Source Extensions from here on, for a painter that can't keep up
	 * with the frames WebCodecs decodes. Returns false when the stream can't be played that way.
	 */
	preferElement(): boolean {
		if (this.#elementFailed) return false;
		const config = this.source.out.config.peek();
		if (!config || !ElementDecoder.supported(config)) return false;
		this.#viaElement.set(true);
		return true;
	}

	// Swaps the element on show for `track`'s, once that has a picture of its own.
	#show(track: DecoderTrack | undefined): void {
		const token = ++this.#showing;
		const swap = () => {
			if (token !== this.#showing || this.#shown === track) return;
			this.#shown?.releaseElement();
			this.#shown = track;
			this.#out.element.set(track?.element);
		};
		const element = track?.element;
		if (!element || element.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) swap();
		else element.addEventListener("loadeddata", swap, { once: true });
	}

	// Read from the full catalog entry, which the decoder config omits, so a rising entry resizes Sync.
	// Each in-flight rendition stays tied to the catalog it subscribed to: during a source switch the
	// shared catalog already describes the next broadcast, and the same track name there is a
	// different rendition.
	#runJitter(effect: Effect): void {
		const floor = (track: string | undefined, catalog: Getter<Catalog.Root | undefined> | undefined) => {
			if (track === undefined || catalog === undefined) return undefined;
			const config = effect.get(catalog)?.video?.renditions?.[track];
			return config && renditionJitter(config);
		};
		const activeTrack = effect.get(this.#active);
		const active = floor(activeTrack?.track, activeTrack?.catalog);
		const pendingTrack = effect.get(this.#pending);
		const pending = floor(pendingTrack?.track, pendingTrack?.catalog);
		const jitter = switchJitter({ active, pending });
		const lead = effect.get(this.#viaElement) ? effect.get(this.#elementLead) : Time.Milli.zero;
		effect.set(this.#out.jitter, lead > 0 ? Time.Milli.add(jitter ?? Time.Milli.zero, lead) : jitter);
	}

	#runElementLead(effect: Effect): void {
		// Paused, the element can't fall behind, so the quiet says nothing.
		if (!effect.get(this.#viaElement) || !effect.get(this.in.enabled)) return;
		effect.get(this.#elementLags);
		if (effect.get(this.#elementLead) <= this.#elementFloor) return;
		effect.timer(() => {
			this.#elementEasedAt = performance.now();
			this.#elementLead.update((lead) =>
				Time.Milli.max(this.#elementFloor, Time.Milli.sub(lead, ELEMENT_LEAD_EASE)),
			);
		}, this.#elementHold);
	}

	#runPending(effect: Effect): void {
		const viaElement = effect.get(this.#viaElement);
		const values = effect.getAll([this.in.enabled, this.source.in.broadcast, this.#selection]);
		if (!values) {
			// Close the active track when disabled (e.g. paused or not visible).
			// The pending cleanup won't do this because it was already promoted to #active.
			this.#active.set(undefined);
			return;
		}
		const [_, broadcast, { track, identity }] = values;

		// Honor a per-rendition `broadcast` override: subscribe on the resolved source
		// broadcast instead of the catalog's own broadcast.
		const active: Moq.Broadcast.Consumer | undefined = broadcast.relativeBroadcast(effect, identity.broadcast);
		if (!active) {
			// Going offline should clear the last rendered frame.
			this.#active.set(undefined);
			this.#clearCurrentFrame();
			this.#show(undefined);
			this.#out.buffered.set([]);
			return;
		}

		// A rotated or mirrored picture stays on the canvas, which draws it that way.
		const presentation = this.source.out.catalog.peek();
		const element =
			viaElement &&
			!presentation?.rotation &&
			!presentation?.flip &&
			ElementDecoder.supported(identity.decoder) &&
			typeof document !== "undefined"
				? document.createElement("video")
				: undefined;

		// Start a new pending effect.
		let pending: DecoderTrack | undefined = new DecoderTrack({
			sync: this.sync,
			broadcast: active,
			track,
			config: identity.decoder,
			stats: this.#out.stats,
			lagged: this.#out.lagged,
			dropped: this.#out.dropped,
			catalog: broadcast.out.catalog,
			element,
			elementFailed: () => {
				this.#elementFailed = true;
				this.#viaElement.set(false);
			},
			elementLagged: (starved) => {
				this.#elementLags.update((lags) => lags + 1);
				if (!starved) return;
				if (performance.now() - this.#elementEasedAt < ELEMENT_LEAD_RELAPSE) {
					this.#elementHold = Math.min(ELEMENT_LEAD_HOLD_MAX, this.#elementHold * 2);
					this.#elementFloor = Time.Milli.min(
						ELEMENT_LEAD_MAX,
						Time.Milli.add(this.#elementLead.peek(), ELEMENT_LEAD_MARGIN),
					);
				}
				this.#elementLead.update((lead) =>
					Time.Milli.min(ELEMENT_LEAD_MAX, Time.Milli.add(lead, ELEMENT_LEAD_STEP)),
				);
			},
		});
		effect.set(this.#pending, { track, catalog: broadcast.out.catalog });

		effect.cleanup(() => pending?.close());

		// A rendition that hasn't caught up by now may never, so it starts again from the next group.
		effect.interval(() => {
			if (pending && this.#active.peek()) pending.skipBacklog();
		}, CATCH_UP);

		effect.run((effect) => {
			if (!pending) return;

			const current = effect.get(this.#active);
			// A starved rendition holds the link the new one needs to start: its subscription goes at once, and the
			// last picture stays up until the new one's first frame.
			if (current && !effect.get(this.#out.stalled)) {
				// A zero timestamp is a rendered frame, not a missing one.
				const pendingTimestamp = effect.get(pending.timestamp);
				if (pendingTimestamp === undefined) return;

				// Hold off until the new rendition has caught up to the picture it's replacing.
				if (!caughtUp({ playhead: pendingTimestamp, active: effect.get(current.timestamp) })) return;
			}

			// Upgrade the pending track to active.
			// #runActive will be in charge of it now.
			this.#active.set(pending);
			this.#pending.set(undefined);
			pending = undefined;

			// This effect is done; close it to avoid a useless re-run.
			effect.close();
		});
	}

	#runActive(effect: Effect): void {
		const active = effect.get(this.#active);
		if (!active) {
			// Clear stale data when disabled (e.g. paused or not visible).
			this.#out.buffered.set([]);
			this.#out.decoding.set(0);
			this.#out.held.set(0);
			return;
		}

		effect.cleanup(() => active.close());
		if (active.element) {
			active.keepElement = true;
			this.#show(active);
		}

		// Clone the frame so we own it independently of the DecoderTrack.
		// proxy() would share the same reference, allowing the source to close our frame.
		effect.run((inner) => {
			const frame = inner.get(active.frame);
			if (!frame) return; // A promoted track holds the previous picture until its first frame.
			if (!active.element) this.#show(undefined);
			this.#out.timestamp.set(Time.Milli.fromMicro(frame.timestamp as Time.Micro));
			this.#out.frame.update((prev) => {
				prev?.close();
				return frame.clone();
			});
		});
		effect.proxy(this.#out.buffered, active.buffered);
		effect.proxy(this.#out.decoding, active.decoding);
		effect.proxy(this.#out.held, active.held);
	}

	#runDisplay(effect: Effect): void {
		const catalog = effect.get(this.source.out.catalog);
		if (!catalog) return;

		const display = catalog.display;
		if (display) {
			effect.set(this.#out.display, { width: display.width, height: display.height });
			return;
		}

		const frame = effect.get(this.#out.frame);
		if (!frame) return;

		effect.set(
			this.#out.display,
			rotateVideoDimensions({ width: frame.displayWidth, height: frame.displayHeight }, catalog.rotation),
		);
	}

	#runBuffering(effect: Effect): void {
		const enabled = effect.get(this.in.enabled);
		if (!enabled) return;

		const frame = effect.get(this.#out.frame);
		if (!frame) {
			this.#out.stalled.set(true);
			return;
		}

		this.#out.stalled.set(false);

		effect.timer(() => {
			this.#out.stalled.set(true);
		}, BUFFERING);
	}

	close() {
		this.#clearCurrentFrame();

		this.#signals.close();
		this.#showing++;
		this.#shown?.releaseElement();
		this.#shown = undefined;
		this.#out.element.set(undefined);
	}

	// Whether the WebCodecs video decoder can play this config.
	static supported = supported;
}

interface DecoderTrackProps {
	sync: Sync;
	broadcast: Moq.Broadcast.Consumer;
	track: string;
	config: DecoderConfig;
	// The broadcast catalog this subscription started from. Updates on that broadcast still apply;
	// a later source does not.
	catalog: Getter<Catalog.Root | undefined>;

	stats: Signal<Stats | undefined>;
	lagged: Signal<number>;
	dropped: Signal<Dropped>;

	// Set to play through this element with Media Source Extensions rather than decode with WebCodecs.
	element?: HTMLVideoElement;
	elementFailed?: () => void;
	elementLagged?: (starved: boolean) => void;
}

// `due` is when, in wall time, a frame waiting for its time should go in.
type Encoded = { chunk: EncodedVideoChunk; group: number; timestamp: Time.Milli; due?: number };

class DecoderTrack {
	sync: Sync;
	broadcast: Moq.Broadcast.Consumer;
	track: string;
	config: DecoderConfig;
	catalog: Getter<Catalog.Root | undefined>;
	stats: Signal<Stats | undefined>;
	lagged: Signal<number>;
	dropped: Signal<Dropped>;
	readonly element: HTMLVideoElement | undefined;
	// Set by the owner once the element is on show, which then releases it instead of `close`.
	keepElement = false;
	#elementFailed: (() => void) | undefined;
	#elementLagged: ((starved: boolean) => void) | undefined;

	timestamp = new Signal<Time.Milli | undefined>(undefined);
	frame = new Signal<VideoFrame | undefined>(undefined);

	// Frames given to the decoder and not out of it yet, and those decoded and waiting for their time.
	decoding = new Signal<number>(0);
	held = new Signal<number>(0);

	// Encoded frames waiting for their time to be decoded, oldest first, and what feeds them.
	#encoded: Encoded[] = [];
	#feed: ((all?: boolean) => void) | undefined;
	// Each frame that measures the decoder, by timestamp: when it went in and how far it was reordered behind a later
	// picture. And the lead those needed lately.
	#measured = new Map<number, { at: number; reorder: number; late: number }>();
	#newest: Time.Milli | undefined;
	#needed: { at: number; lead: number }[] = [];
	#lead: number = MIN_LEAD;

	// Network jitter + decode buffer.
	buffered = new Signal<Container.BufferedRanges>([]);

	// Decoded frames waiting to be rendered.
	#buffered = new Signal<Container.BufferedRanges>([]);

	// The last discontinuity count seen from the container consumer; doubles as a generation
	// so in-flight decodes from before a rewind can be dropped on output.
	#discontinuity = 0;
	// The last count seen, which a hole that was played across leaves ahead of the generation.
	#counted = 0;
	// The generation each frame in the decoder went in under, by timestamp.
	#fedIn = new Map<number, number>();

	// The newest group handed to the decoder, and the group a skip drops frames up to.
	#group: number | undefined;
	#skipThrough: number | undefined;
	// Drops what the decoder holds, so a skip doesn't wait on decodes it is abandoning.
	#flush: (() => void) | undefined;
	#retry = new Retry();
	// When decoded frames first fell `LAG` behind, and how far, while they still are.
	#behind: { at: Time.Milli; lag: Time.Milli } | undefined;
	// The first frame of the subscription's second group. The first is the backlog a subscription starts with, which
	// even a decoder faster than real time takes a while to work off.
	#judgeFrom: Time.Milli | undefined;
	// When decoded frames first fell `DRIFT` behind, and how far, and when the last drift jump was.
	#drift: { at: Time.Milli; lag: Time.Milli } | undefined;
	#drifted = Number.NEGATIVE_INFINITY;
	// Set when drifting, to jump at the next group's keyframe.
	#jump = false;
	// The newest timestamp the decoder put out.
	#decodedThrough: Time.Milli | undefined;

	#signals = new Effect();

	constructor(props: DecoderTrackProps) {
		this.sync = props.sync;
		this.broadcast = props.broadcast;
		this.track = props.track;
		this.config = props.config;
		this.catalog = props.catalog;
		this.stats = props.stats;
		this.lagged = props.lagged;
		this.dropped = props.dropped;
		this.element = props.element;
		this.#elementFailed = props.elementFailed;
		this.#elementLagged = props.elementLagged;

		this.#signals.run(this.#run.bind(this));
	}

	#run(effect: Effect): void {
		effect.get(this.#retry.count);
		this.#group = undefined;
		this.#skipThrough = undefined;
		this.#behind = undefined;
		this.#judgeFrom = undefined;
		this.#drift = undefined;
		this.#jump = false;
		this.#decodedThrough = undefined;
		// A subscription starts from the last keyframe, whose frames would all look late to "adaptive".
		this.sync.settle();
		const sub = subscribeMedia(effect, {
			broadcast: this.broadcast,
			track: this.track,
			priority: Catalog.PRIORITY.video,
			// The backlog, like the consumers below: a group cut at the delay loses the frames a stall held up, which
			// catch-up is there to play through.
			maxAge: this.sync.out.backlog,
		});
		if (!sub) return;

		const init: VideoDecoderInit = {
			output: async (frame: VideoFrame) => {
				try {
					this.decoding.update((count) => Math.max(0, count - 1));
					const measured = this.#measured.get(frame.timestamp);
					if (measured !== undefined) {
						this.#measured.delete(frame.timestamp);
						this.#learn(measured);
					}

					// The generation this frame went into the decoder in. A frame from before a rewind belongs to the
					// reneged timeline: it was decoded for the frames after it to refer to, but must not be shown.
					const generation = this.#fedIn.get(frame.timestamp) ?? this.#discontinuity;
					this.#fedIn.delete(frame.timestamp);
					if (generation !== this.#discontinuity) {
						this.#drop("skipped");
						return;
					}

					const timestamp = Time.Milli.fromMicro(frame.timestamp as Time.Micro);
					if (timestamp < (this.timestamp.peek() ?? 0)) {
						// Late frame, don't render it.
						this.#drop("late");
						return;
					}

					// `received()` runs at submit, so a frame is anchored by the time it decodes.
					// Reaching here unanchored means a rewind reset the clock after this frame's
					// received(), so it predates the current timeline. Drop it: painting it would
					// set `timestamp` from the old timeline and late-reject the whole rewind.
					if (this.sync.out.reference.peek() === undefined) return;

					if (this.#lagging(timestamp)) {
						this.#drop("behind");
						this.lagged.update((count) => count + 1);
						this.skipBacklog();
						return;
					}
					this.#decodedThrough = Time.Milli.max(this.#decodedThrough ?? timestamp, timestamp);
					const drift = this.#drifting(timestamp);
					if (drift) {
						this.#jump = true;
						if (drift === "again") this.lagged.update((count) => count + 1);
					}

					if (this.frame.peek() === undefined) {
						// Render something while we wait for the sync to catch up.
						this.frame.set(frame.clone());
					}

					// Returns immediately when the latency is "instant".
					this.held.update((count) => count + 1);
					let ok: boolean | undefined;
					try {
						ok = await effect.race(this.sync.wait(timestamp).then(() => true));
					} finally {
						this.held.update((count) => Math.max(0, count - 1));
					}
					if (!ok) return;
					if (generation !== this.#discontinuity) return; // a rewind happened while waiting

					if (timestamp < (this.timestamp.peek() ?? 0)) {
						// Late frame, don't render it.
						// NOTE: This can happen when the ref is updated, such as on playback start.
						this.#drop("late");
						return;
					}

					this.timestamp.set(timestamp);

					// Trim the decode buffer as frames are rendered
					this.#trimBuffered(timestamp);

					this.frame.update((prev) => {
						prev?.close();
						return frame.clone(); // avoid closing the frame here
					});
				} finally {
					frame.close();
				}
			},
			// TODO bubble up error
			error: (error) => {
				// The read loop stops at the closed decoder and subscribes again with a new one.
				console.error("video decoder error", error);
			},
		};
		const decoder: FrameDecoder = this.element
			? new ElementDecoder(init, {
					sync: this.sync,
					element: this.element,
					init:
						this.config.container.kind === "cmaf"
							? base64ToBytes(this.config.container.init)
							: new Uint8Array(),
					size: () => {
						const config = this.catalog.peek()?.video?.renditions?.[this.track];
						return config?.codedWidth && config.codedHeight
							? { width: config.codedWidth, height: config.codedHeight }
							: undefined;
					},
					failed: () => this.#elementFailed?.(),
					lagged: (starved) => {
						this.lagged.update((count) => count + 1);
						this.#elementLagged?.(starved);
					},
				})
			: new VideoDecoder(init);
		effect.cleanup(() => {
			if (decoder.state !== "closed") decoder.close();
		});
		this.#runFeed(effect, decoder);

		// Input processing - depends on container type
		if (this.config.container.kind === "cmaf") {
			this.#runCmaf(effect, sub, decoder);
		} else {
			this.#runLegacy(effect, sub, decoder);
		}
	}

	#runLegacy(effect: Effect, sub: Moq.Track.Subscriber, decoder: FrameDecoder): void {
		const format =
			this.config.container.kind === "loc"
				? new Container.Loc.Format("video")
				: new Container.Legacy.Format(this.config);
		// Create consumer that reorders groups/frames up to the provided latency.
		const consumer = new Container.Consumer(sub, {
			format,
			maxAge: this.sync.out.backlog,
			patience: this.sync.out.patience,
		});
		effect.cleanup(() => consumer.close());

		// Combine network jitter buffer with decode buffer
		effect.run((inner) => {
			const network = inner.get(consumer.buffered);
			const decode = inner.get(this.#buffered);
			this.buffered.update(() => Container.mergeBufferedRanges(network, decode));
		});

		const config: VideoDecoderConfig = {
			codec: this.config.codec,
			description: this.config.description ? Util.Hex.toBytes(this.config.description) : undefined,
			displayAspectWidth: this.config.displayAspectWidth,
			displayAspectHeight: this.config.displayAspectHeight,
			optimizeForLatency: this.config.optimizeForLatency,
			// @ts-expect-error Only supported by Chrome, so the renderer has to flip manually.
			flip: false,
		};
		decoder.configure(config);
		this.#watchFlush(effect, decoder, config);

		let previous: Time.Micro | undefined;
		let latest: number | undefined;

		effect.spawn(async () => {
			for (;;) {
				const next = await nextMedia(consumer);
				if (!next) break;

				const { frame } = next;
				// Publisher rewound: flush queued/in-flight video and re-anchor before decoding.
				if (this.#onDiscontinuity(next.discontinuity, frame?.timestamp, previous)) previous = undefined;

				if (!frame) continue; // The group is done

				// An older keyframe would replace the codec references needed by live deltas. Group
				// sequences only grow within a subscription, so a discontinuity (which a stale marker
				// can raise) never resets this guard. Rejected payloads still count as received bytes.
				const stale = latest !== undefined && next.group < latest;
				this.stats.update((current) => ({
					frameCount: (current?.frameCount ?? 0) + (stale ? 0 : 1),
					bytesReceived: (current?.bytesReceived ?? 0) + frame.payload.byteLength,
				}));
				if (stale) continue;

				// Mark that we received this frame right now.
				const timestamp = Time.Milli.fromMicro(frame.timestamp as Time.Micro);
				this.sync.received(timestamp, "video");
				this.#retry.ok();

				const chunk = new EncodedVideoChunk({
					type: frame.keyframe ? "key" : "delta",
					data: frame.payload,
					timestamp: frame.timestamp,
				});

				// Track decode buffer: frames sent to decoder but not yet rendered. Only bridge from
				// the previous frame when the consumer says nothing is missing in between. Group ids
				// can't answer that: they aren't required to be sequential (some encoders derive them
				// from DTS), so adjacency neither proves continuity nor rules out a gap the consumer
				// skipped, and reporting a skipped span as decoded overstates the buffer.
				if (previous !== undefined && next.continuous) {
					this.#addBuffered(Time.Milli.fromMicro(previous), Time.Milli.fromMicro(frame.timestamp));
				}

				previous = frame.timestamp;

				if (decoder.state === "closed") break;
				latest = next.group;
				this.#enqueue({ chunk, group: next.group, timestamp });
			}
			this.#retry.schedule(effect, `video ${this.track}`);
		});
	}

	#runCmaf(effect: Effect, sub: Moq.Track.Subscriber, decoder: FrameDecoder): void {
		const container = this.config.container;
		if (container.kind !== "cmaf") return;

		const initSegment = base64ToBytes(container.init);
		const init = Container.Cmaf.decodeInitSegment(initSegment);
		const description = this.config.description ? Util.Hex.toBytes(this.config.description) : init.description;

		const cmaf = new Container.Cmaf.Format(init);
		// An element plays the fragments themselves, so each stays with the first frame read out of it.
		const whole = new WeakMap<Uint8Array, Uint8Array>();
		const consumer = new Container.Consumer(sub, {
			format: this.element
				? {
						decode: (fragment) => {
							const frames = cmaf.decode(fragment);
							if (frames[0]) whole.set(frames[0].payload, fragment);
							return frames;
						},
					}
				: cmaf,
			maxAge: this.sync.out.backlog,
			patience: this.sync.out.patience,
		});
		effect.cleanup(() => consumer.close());

		// Combine network jitter buffer with decode buffer
		effect.run((inner) => {
			const network = inner.get(consumer.buffered);
			const decode = inner.get(this.#buffered);
			this.buffered.update(() => Container.mergeBufferedRanges(network, decode));
		});

		// Configure decoder with description from catalog
		const config: VideoDecoderConfig = {
			codec: this.config.codec,
			description,
			displayAspectWidth: this.config.displayAspectWidth,
			displayAspectHeight: this.config.displayAspectHeight,
			optimizeForLatency: this.config.optimizeForLatency,
			// @ts-expect-error Only supported by Chrome, so the renderer has to flip manually.
			flip: false,
		};
		decoder.configure(config);
		this.#watchFlush(effect, decoder, config);

		let previous: Time.Micro | undefined;
		let latest: number | undefined;

		effect.spawn(async () => {
			for (;;) {
				const next = await nextMedia(consumer);
				if (!next) break;

				const { frame } = next;
				// Publisher rewound: flush queued/in-flight video and re-anchor before decoding.
				if (this.#onDiscontinuity(next.discontinuity, frame?.timestamp, previous)) previous = undefined;

				if (!frame) continue;

				// An older keyframe would replace the codec references needed by live deltas. Group
				// sequences only grow within a subscription, so a discontinuity (which a stale marker
				// can raise) never resets this guard. Rejected payloads still count as received bytes.
				const stale = latest !== undefined && next.group < latest;
				this.stats.update((current) => ({
					frameCount: (current?.frameCount ?? 0) + (stale ? 0 : 1),
					bytesReceived: (current?.bytesReceived ?? 0) + frame.payload.byteLength,
				}));
				if (stale) continue;

				// Mark that we received this frame right now.
				const timestamp = Time.Milli.fromMicro(frame.timestamp);
				this.sync.received(timestamp, "video");
				this.#retry.ok();

				// Track decode buffer (see #runLegacy: bridge on the consumer's continuity signal,
				// never on group adjacency, which proves nothing about the timeline).
				if (previous !== undefined && next.continuous) {
					this.#addBuffered(Time.Milli.fromMicro(previous), Time.Milli.fromMicro(frame.timestamp));
				}

				previous = frame.timestamp;

				if (decoder.state === "closed") break;
				latest = next.group;
				const chunk = new EncodedVideoChunk({
					type: frame.keyframe ? "key" : "delta",
					data: frame.payload,
					timestamp: frame.timestamp,
					duration: frame.duration,
				});
				const fragment = whole.get(frame.payload);
				if (fragment) fragments.set(chunk, fragment);
				this.#enqueue({ chunk, group: next.group, timestamp });
			}
			this.#retry.schedule(effect, `video ${this.track}`);
		});
	}

	/**
	 * Drop the rest of the group being decoded, and what the decoder still holds of it, and pick up at
	 * the next one. A rendition joined mid-group starts behind by the part of the group already played,
	 * and one that decodes no faster than real time never makes that up.
	 */
	skipBacklog(): void {
		if (this.#group === undefined) return;
		const through = this.#group;
		this.#skipThrough = through;
		const kept = this.#encoded.filter((encoded) => encoded.group > through);
		this.#drop("skipped", this.#encoded.length - kept.length);
		this.#encoded = kept;
		this.#jump = false;
		this.#drift = undefined;
		this.#decodedThrough = undefined;
		this.#flush?.();
		this.#feed?.();
	}

	// Whether the newest frame the decoder put out is already behind the playhead.
	#behindPlayhead(): boolean {
		const now = this.sync.now();
		return now !== undefined && this.#decodedThrough !== undefined && this.#decodedThrough < now;
	}

	#runFeed(effect: Effect, decoder: FrameDecoder): void {
		let timer: ReturnType<typeof setTimeout> | undefined;
		// The first frame goes at once: it is the picture shown while the clock comes up to it.
		let started = false;
		this.#encoded = [];
		this.#forget();
		this.decoding.set(0);

		// `all` feeds what is queued whatever its time.
		const feed = (all = false) => {
			clearTimeout(timer);
			timer = undefined;
			const head = this.#encoded[0]?.due;
			const late = head === undefined ? 0 : Math.max(0, performance.now() - head) * this.sync.clockRate;
			while (this.#encoded.length > 0) {
				if (decoder.state === "closed") return;
				const next = this.#encoded[0];
				const ahead = started ? this.#ahead(next.timestamp) : undefined;
				// An element buffers what it's given and needs it well ahead of its time, so nothing waits for it.
				if (!all && !this.element && ahead !== undefined && ahead > this.#lead) {
					const wait = (ahead - this.#lead) / this.sync.clockRate;
					next.due = performance.now() + wait;
					timer = setTimeout(() => feed(), Math.min(wait, FEED_RECHECK));
					return;
				}
				if (this.#jump && next.chunk.type === "key" && this.#group !== undefined && next.group > this.#group) {
					this.#jump = false;
					if (this.#behindPlayhead()) {
						this.#drop("drift");
						this.skipBacklog();
						return;
					}
				}
				this.#encoded.shift();
				if (this.#skipping(next.group)) {
					this.#drop("skipped");
					continue;
				}
				started = true;
				this.#measure(
					next.chunk.timestamp,
					next.timestamp,
					all ? undefined : ahead,
					decoder.decodeQueueSize,
					late,
				);
				this.#fed(next.group, next.timestamp);
				this.#fedIn.set(next.chunk.timestamp, this.#discontinuity);
				this.decoding.update((count) => count + 1);
				decoder.decode(next.chunk);
			}
		};
		this.#feed = feed;
		effect.cleanup(() => {
			clearTimeout(timer);
			this.#feed = undefined;
			this.#encoded = [];
			this.#forget();
		});
	}

	#enqueue(encoded: Encoded): void {
		this.#encoded.push(encoded);
		this.#feed?.();
	}

	// How far ahead of the playhead `timestamp` is, or undefined when it can't wait: nothing to measure against yet,
	// or "instant", which holds nothing.
	#ahead(timestamp: Time.Milli): number | undefined {
		if (this.sync.out.instant.peek()) return undefined;
		const now = this.sync.now();
		return now === undefined ? undefined : timestamp - now;
	}

	#measure(key: number, timestamp: Time.Milli, ahead: number | undefined, queued: number, late: number): void {
		const newest = this.#newest;
		const reorder = newest === undefined ? 0 : Math.max(0, newest - timestamp);
		this.#newest = Math.max(newest ?? timestamp, timestamp) as Time.Milli;
		if (newest !== undefined && ahead !== undefined && ahead > 0 && queued === 0)
			this.#measured.set(key, { at: performance.now(), reorder, late });
	}

	#forget(): void {
		this.#measured.clear();
		this.#fedIn.clear();
		this.#newest = undefined;
	}

	#learn(fed: { at: number; reorder: number; late: number }): void {
		const now = performance.now();
		const took = (now - fed.at) * this.sync.clockRate;
		this.#needed.push({ at: now, lead: Math.min(MAX_LEAD, took + SLACK + fed.reorder + fed.late) });
		while (this.#needed[0].at < now - LEAD_WINDOW) this.#needed.shift();
		let lead: number = MIN_LEAD;
		for (const needed of this.#needed) lead = Math.max(lead, needed.lead);
		this.#lead = lead;
	}

	#drop(reason: keyof Dropped, count = 1): void {
		if (count <= 0) return;
		this.dropped.update((dropped) => ({ ...dropped, [reason]: dropped[reason] + count }));
	}

	/**
	 * Whether decoded frames have stayed `LAG` behind the playhead for `LAG_FOR` without gaining on it. The decoder
	 * queue is unbounded, so one slower than real time would otherwise fall further behind live for as long as it plays.
	 */
	#lagging(timestamp: Time.Milli): boolean {
		const now = this.sync.now();
		if (now === undefined || this.#skipThrough !== undefined) return false;
		if (this.#judgeFrom === undefined || timestamp < this.#judgeFrom) return false;
		const lag = Time.Milli.sub(now, timestamp);
		if (lag < LAG) {
			this.#behind = undefined;
			return false;
		}
		const at = Time.Milli.now();
		if (!this.#behind) {
			this.#behind = { at, lag };
			return false;
		}
		if (at - this.#behind.at < LAG_FOR) return false;
		const gained = this.#behind.lag - lag;
		this.#behind = gained > LAG_FOR / 2 ? { at, lag } : undefined;
		return this.#behind === undefined;
	}

	#drifting(timestamp: Time.Milli): "once" | "again" | undefined {
		const now = this.sync.now();
		if (now === undefined || this.#skipThrough !== undefined || this.#jump) return undefined;
		if (this.#judgeFrom === undefined || timestamp < this.#judgeFrom) return undefined;
		const lag = Time.Milli.sub(now, timestamp);
		const at = Time.Milli.now();
		if (lag < DRIFT) {
			this.#drift = undefined;
			return undefined;
		}
		if (!this.#drift) {
			this.#drift = { at, lag };
			return undefined;
		}
		if (at - this.#drift.at < DRIFT_FOR) return undefined;
		const rate = (this.#drift.lag - lag) / (at - this.#drift.at);
		this.#drift = undefined;
		if (rate * 2 * DRIFT_FOR >= lag) return undefined;
		const again = at - this.#drifted < DRIFT_REPEAT;
		this.#drifted = at;
		return again ? "again" : "once";
	}

	#fed(group: number, timestamp: Time.Milli): void {
		if (this.#judgeFrom === undefined && this.#group !== undefined && group !== this.#group)
			this.#judgeFrom = timestamp;
		this.#group = group;
	}

	#skipping(group: number): boolean {
		if (this.#skipThrough === undefined) return false;
		if (group <= this.#skipThrough) return true;
		this.#skipThrough = undefined;
		return false;
	}

	#watchFlush(effect: Effect, decoder: FrameDecoder, config: VideoDecoderConfig): void {
		this.#flush = () => {
			if (decoder.state !== "configured") return;
			decoder.reset();
			decoder.configure(config);
			this.#drop("skipped", this.decoding.peek());
			this.decoding.set(0);
			this.#forget();
		};
		effect.cleanup(() => {
			this.#flush = undefined;
		});
	}

	// React to the container consumer's discontinuity counter. On a change the publisher has
	// rewound the timeline, so drop what's queued downstream and re-anchor the shared clock
	// before the new utterance. Clearing `timestamp` is load-bearing: otherwise its stale high
	// value would late-reject the rewound (lower-timestamp) frames at the output guard. Bumping
	// the generation drops in-flight decodes on output. The held frame is left in place so the
	// last picture shows until the new keyframe renders, instead of flashing empty. Returns true
	// if a rewind was handled.
	#onDiscontinuity(count: number, timestamp: Time.Micro | undefined, previous: Time.Micro | undefined): boolean {
		if (count === this.#counted) return false;
		if (!this.sync.out.buffered.peek()) {
			// Live, the count also rises for a hole the consumer skipped, a group the link never finished. The
			// timeline runs on past it, so what is queued from before it still plays and the clock stays where it
			// is: dropped and anchored again, a hole would cost the whole delay twice over. Which it is shows on
			// the next frame.
			if (timestamp === undefined) return false;
			if (previous !== undefined && timestamp > previous) {
				this.#counted = count;
				return false;
			}
		}
		this.#counted = count;
		// The count also rises while a group carries on, whose queued frames the frames after them refer to, and
		// fed as they arrived they would all be in the decoder by now anyway. They go in under the old generation.
		this.#feed?.(true);
		this.#discontinuity = count;
		this.#measured.clear();
		this.#newest = undefined;
		this.timestamp.set(undefined);
		this.#buffered.set([]);
		this.sync.reset();
		return true;
	}

	// Add a range to the decode buffer (decoded, waiting to render)
	#addBuffered(start: Time.Milli, end: Time.Milli): void {
		if (start > end) return;

		this.#buffered.mutate((current) => {
			for (const range of current) {
				// Check if there's any overlap, then merge
				if (range.start <= end && range.end >= start) {
					range.start = Time.Milli.min(range.start, start);
					range.end = Time.Milli.max(range.end, end);
					return;
				}
			}

			current.push({ start, end });
			current.sort((a, b) => a.start - b.start);
		});
	}

	// Trim the decode buffer up to the rendered timestamp
	#trimBuffered(timestamp: Time.Milli): void {
		this.#buffered.mutate((current) => {
			while (current.length > 0) {
				if (current[0].end >= timestamp) {
					current[0].start = Time.Milli.max(current[0].start, timestamp);
					break;
				}
				current.shift();
			}
		});
	}

	releaseElement(): void {
		if (this.element) ElementDecoder.release(this.element);
	}

	close(): void {
		this.#signals.close();

		this.frame.update((prev) => {
			prev?.close();
			return undefined;
		});
		if (!this.keepElement) this.releaseElement();
	}
}

async function supported(config: Catalog.VideoConfig): Promise<boolean> {
	if (!Catalog.containerSupported(config.container)) {
		// `kind` is the literal "unknown" tag; the container the publisher actually named is in `raw`.
		const kind = config.container.kind === "unknown" ? config.container.raw.kind : config.container.kind;
		console.warn(`video: ignoring rendition with unknown container: ${kind}`);
		return false;
	}

	let description: Uint8Array | undefined;
	if (config.description) {
		description = Util.Hex.toBytes(config.description);
	} else if (config.container.kind === "cmaf") {
		try {
			description = Container.Cmaf.decodeInitSegment(base64ToBytes(config.container.init)).description;
		} catch (err) {
			// A malformed init segment means we can't extract the codec
			// description, so we can't probe support reliably. Reject the
			// track rather than letting isConfigSupported pass on a
			// description-less config and then having runCmaf fail later.
			console.warn(`video: malformed CMAF init segment for codec ${config.codec}`, err);
			return false;
		}
	}
	const { supported } = await VideoDecoder.isConfigSupported({
		codec: config.codec,
		description,
		displayAspectWidth: config.displayAspectWidth,
		displayAspectHeight: config.displayAspectHeight,
		optimizeForLatency: playbackIdentity(config).decoder.optimizeForLatency,
	});

	if (supported) return true;

	// Safari rejects `avc3.*` codec strings even though its H.264 decoder handles
	// inline SPS/PPS. Rewrite to `avc1.*` and retry; mutate config.codec so the
	// later `decoder.configure()` call uses the accepted string too.
	if (config.codec.startsWith("avc3.")) {
		const avc1 = `avc1.${config.codec.slice("avc3.".length)}`;
		const retry = await VideoDecoder.isConfigSupported({
			codec: avc1,
			description,
			displayAspectWidth: config.displayAspectWidth,
			displayAspectHeight: config.displayAspectHeight,
			optimizeForLatency: playbackIdentity(config).decoder.optimizeForLatency,
		});
		if (retry.supported) {
			config.codec = avc1;
			return true;
		}
	}

	return false;
}

Object.assign(supported, { [supportCacheKey]: decoderConfigKey });
