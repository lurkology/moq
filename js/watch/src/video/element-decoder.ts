import type { Sync } from "../sync";
import { av1Config, avcSample, fragment, initSegment, type Sample, TIMESCALE } from "./fmp4";

const PLACEHOLDER = 2;

/** Whether `frame` is one an ElementDecoder made for its timing, with no picture to draw. */
export function isPlaceholder(frame: VideoFrame): boolean {
	return frame.format === "I420" && frame.codedWidth === PLACEHOLDER && frame.codedHeight === PLACEHOLDER;
}

/** The part of a VideoDecoder a rendition's pipeline drives. */
export type FrameDecoder = Pick<VideoDecoder, "state" | "decodeQueueSize" | "decode" | "configure" | "reset" | "close">;

// Media time starts this far into the element's timeline, so a publisher that rewinds a little stays on it.
const PAD = 10 * TIMESCALE;
const TICK_MS = 50;
// Further than this from the clock, the element seeks rather than play faster or slower to it.
const MAX_DRIFT = 1;
const MIN_RATE = 0.75;
const MAX_RATE = 1.25;
// Catching up to the clock asks for at most this many frames a second more than the clock does: a decoder that keeps
// up with a 4K120 stream has little to spare, and asked for 150 fps it stalls and falls further behind.
const CATCH_UP_FPS = 6;
const SEEK_GAP_MS = 500;
// What stays buffered behind the playhead, and how often the rest is removed.
const KEEP_BEHIND = 5;
const TRIM_EVERY = 100;
// An element that shows less than this share of the frames due, for this many seconds running, is decoding behind
// the clock or starved of frames to decode ahead. It starts over at the next keyframe, as a WebCodecs rendition does,
// and not again for a while.
const LAG_SHARE = 0.5;
const LAG_SECONDS = 2;
const LAG_REST_MS = 5000;
// An element that lags with its playhead this far behind the clock most of the time has frames to spare and decodes too
// slowly to show them, which a longer lead doesn't help. One that mostly kept to the clock, freezing now and then, ran
// short of frames to decode ahead.
const SLOW_BEHIND = 0.2;
const STARVED_AHEAD = 0.1;
// A decoder starting over at a keyframe, after a seek or a hold, puts the playhead on the clock whichever it is, so
// this long after one says nothing. With nothing else to go on a lag doesn't count as starved, since a lead raised
// for nothing is heard and a lag passed over only comes back.
const SETTLE_MS = 1000;
// What a full buffer keeps behind the playhead.
const QUOTA_KEEP = 2;

type Op = { append: Uint8Array } | { remove: [number, number] };
type Held = { data: Uint8Array; keyframe: boolean; pts: number; dts?: number };

// How many frames H.264 may put between a picture and the one shown right after it: three B-frames in a pyramid,
// x264's default. A decode time is the smallest presentation time not handed out yet, which shows up within this
// many frames. AV1 sends its frames in the order they show.
const AVC_REORDER = 3;

export type ElementDecoderProps = {
	sync: Sync;
	element: HTMLVideoElement;
	/** The picture's size, for the placeholder frames and the track header; the decoder reads the real one. */
	size: () => { width: number; height: number } | undefined;
	/** Called when the element can't play the stream, after which the decoder is closed. */
	failed: () => void;
	/** Called each time the element fell behind and skipped to a keyframe; `starved` when it ran short of frames. */
	lagged: (starved: boolean) => void;
};

function mime(codec: string): string {
	// Parameter sets go in the sample entry here, which is avc1.
	return `video/mp4; codecs="${codec.startsWith("avc3.") ? `avc1.${codec.slice(5)}` : codec}"`;
}

function rangeAt(ranges: TimeRanges, time: number): number {
	for (let i = 0; i < ranges.length; i++) {
		if (ranges.start(i) - 0.001 <= time && time <= ranges.end(i)) return i;
	}
	return -1;
}

/**
 * Plays encoded frames through a `<video>` element with Media Source Extensions, behind the interface of a
 * VideoDecoder.
 *
 * A browser that can't paint WebCodecs frames fast enough can still play the stream itself: Firefox turns every
 * VideoFrame read into a whole-frame conversion, about 21 ms at 4K whatever is read and however, while its own
 * pipeline composites the same stream at the display's rate. Frames are muxed into fragmented MP4 one sample at a
 * time and the element's playhead is steered to the shared clock, so audio and captions keep their timing. Each
 * frame fed comes straight out as a placeholder VideoFrame, which the pipeline times and counts as it does a decoded
 * one; the element shows the picture.
 */
export class ElementDecoder implements FrameDecoder {
	state: CodecState = "unconfigured";
	readonly decodeQueueSize = 0;

	#props: ElementDecoderProps;
	#output: VideoFrameOutputCallback;
	#error: WebCodecsErrorCallback;

	#source?: MediaSource;
	#buffer?: SourceBuffer;
	#url?: string;
	#listening = new AbortController();
	#ops: Op[] = [];
	#timer: ReturnType<typeof setInterval>;
	#ticks = 0;

	#codec = "";
	#description?: Uint8Array;
	// The avcC or av1C of the init segment last appended.
	#config?: Uint8Array;
	#needKey = true;
	// The newest samples in decode order, which wait for the ones that tell their decode time and duration, and
	// their presentation times that no sample has taken as its decode time yet, ascending.
	#held: Held[] = [];
	#times: number[] = [];
	#lastDts = Number.NEGATIVE_INFINITY;
	// The samples of the fragment being put together, and the latest presentation time appended. A browser drops
	// what's buffered where a new fragment overlaps it, and a B-frame shows between frames that went in before it,
	// so the frames that show out of order go in as one fragment: each starts at a frame that shows after all so far.
	#fragment: Sample[] = [];
	#newest = Number.NEGATIVE_INFINITY;
	// How far decode times sit ahead of the presentation times they're drawn from, so none comes after its own
	// frame's: the reorder depth in frames, measured once the first ones tell the frame rate.
	#shift?: number;
	#base?: number;
	#nominal = TIMESCALE / 60;
	#sequence = 0;
	// Where each buffered group starts, in seconds: removing part of one takes the rest of it too.
	#keyframes: number[] = [];
	// Bumped by a reset, so placeholders of frames it dropped don't come out.
	#generation = 0;
	#rebuilt = false;
	#soughtAt = Number.NEGATIVE_INFINITY;
	#heldAt = Number.NEGATIVE_INFINITY;
	// The frames shown as of a second ago, and for how many seconds the element has been showing too few.
	#shown = 0;
	#lagging = 0;
	// How far the playhead sat behind the clock at each tick since the element started lagging.
	#late: number[] = [];
	#laggedAt = Number.NEGATIVE_INFINITY;
	// Set to skip to the next keyframe, and then where that is, in seconds, until the clock gets there.
	#jump = false;
	#resumeAt?: number;
	#holdAt?: number;

	constructor(init: VideoDecoderInit, props: ElementDecoderProps) {
		this.#output = init.output;
		this.#error = init.error;
		this.#props = props;
		this.#timer = setInterval(() => this.#tick(), TICK_MS);
		const element = props.element;
		element.muted = true;
		element.playsInline = true;
		element.disableRemotePlayback = true;
	}

	static supported(config: { codec: string }): boolean {
		if (typeof MediaSource === "undefined" || typeof document === "undefined") return false;
		if (!/^(av01|avc1|avc3)\./.test(config.codec)) return false;
		return MediaSource.isTypeSupported(mime(config.codec));
	}

	/** Detaches whatever a decoder left playing in `element`. */
	static release(element: HTMLVideoElement): void {
		element.pause();
		element.removeAttribute("src");
		element.load();
	}

	configure(config: VideoDecoderConfig): void {
		if (this.state === "closed") return;
		this.#codec = config.codec;
		const description = config.description;
		this.#description =
			description === undefined
				? undefined
				: ArrayBuffer.isView(description)
					? new Uint8Array(description.buffer, description.byteOffset, description.byteLength)
					: new Uint8Array(description);
		this.state = "configured";
		if (!this.#source) this.#attach();
	}

	#attach(): void {
		this.#listening.abort();
		this.#listening = new AbortController();
		const signal = this.#listening.signal;
		const element = this.#props.element;
		const source = new MediaSource();
		this.#source = source;
		this.#buffer = undefined;
		source.addEventListener(
			"sourceopen",
			() => {
				if (source !== this.#source || this.#buffer) return;
				try {
					const buffer = source.addSourceBuffer(mime(this.#codec));
					buffer.addEventListener("updateend", () => this.#pump(), { signal });
					buffer.addEventListener("error", () => this.#fail("source buffer error"), { signal });
					this.#buffer = buffer;
					this.#pump();
				} catch (err) {
					this.#fail(err);
				}
			},
			{ signal },
		);
		element.addEventListener("error", () => this.#fail(element.error?.message ?? "media error"), { signal });
		if (this.#url) URL.revokeObjectURL(this.#url);
		this.#url = URL.createObjectURL(source);
		element.src = this.#url;
	}

	decode(chunk: EncodedVideoChunk): void {
		if (this.state !== "configured") return;
		const data = new Uint8Array(chunk.byteLength);
		chunk.copyTo(data);
		this.#push(data, chunk.type === "key", chunk.timestamp);

		const generation = this.#generation;
		const timestamp = chunk.timestamp;
		queueMicrotask(() => {
			if (this.state !== "configured" || generation !== this.#generation) return;
			const size = this.#props.size();
			this.#output(
				new VideoFrame(Uint8Array.of(16, 16, 16, 16, 128, 128), {
					format: "I420",
					codedWidth: PLACEHOLDER,
					codedHeight: PLACEHOLDER,
					timestamp,
					displayWidth: size?.width ?? 2,
					displayHeight: size?.height ?? 2,
				}),
			);
		});
	}

	#push(payload: Uint8Array, keyframe: boolean, pts: number): void {
		if (this.#needKey && !keyframe) return;

		let data = payload;
		let config = this.#description;
		if (this.#codec.startsWith("av01.")) {
			if (!config && keyframe && !this.#config) config = av1Config(this.#codec, payload);
		} else if (!config) {
			const avc = avcSample(payload);
			data = avc.sample;
			if (keyframe) config = avc.config;
		}
		if (!this.#config && !config) return;

		if (this.#base === undefined || pts < this.#base) {
			// Nothing buffered is on the new timeline.
			if (this.#base !== undefined) this.#clear();
			if (!keyframe) return;
			this.#base = pts - PAD;
		}
		this.#needKey = false;

		// A keyframe behind what's been handed out is a publisher that rewound, which starts over at its own time.
		if (keyframe && pts - (this.#shift ?? 0) < this.#lastDts) this.#flush();
		if (config && !same(config, this.#config)) {
			// What's held was coded under the old parameter sets, so it goes in ahead of the new ones.
			this.#flush();
			this.#config = config;
			const size = this.#props.size();
			this.#ops.push({
				append: initSegment({
					type: this.#codec.startsWith("av01.") ? "av01" : "avc1",
					config,
					width: size?.width ?? 1920,
					height: size?.height ?? 1080,
				}),
			});
		}
		this.#held.push({ data, keyframe, pts });
		let at = this.#times.length;
		while (at > 0 && this.#times[at - 1] > pts) at--;
		this.#times.splice(at, 0, pts);

		const reorder = this.#codec.startsWith("av01.") ? 0 : AVC_REORDER;
		const timed = this.#held[this.#held.length - 1 - reorder];
		if (timed) {
			if (this.#shift === undefined) {
				let gap = this.#nominal;
				for (let i = 1; i < this.#times.length; i++) {
					const between = this.#times[i] - this.#times[i - 1];
					if (between > 0) gap = Math.min(gap, between);
				}
				this.#shift = reorder * gap;
			}
			timed.dts = Math.max(this.#lastDts + 1, (this.#times.shift() ?? pts) - this.#shift);
			this.#lastDts = timed.dts;
		}
		for (;;) {
			const [first, next] = this.#held;
			if (first?.dts === undefined || next?.dts === undefined) break;
			this.#held.shift();
			const duration = next.dts - first.dts;
			// Longer than this is a hole in the stream, which stays one in the buffer.
			if (duration < TIMESCALE / 2) this.#nominal = duration;
			this.#append(first, first.dts, Math.min(duration, this.#nominal));
		}
	}

	// Appends what's held at the frame rate so far, for when nothing after it will tell its timing.
	#flush(): void {
		for (const sample of this.#held) {
			const dts = sample.dts ?? Math.max(this.#lastDts + this.#nominal, sample.pts - (this.#shift ?? 0));
			this.#lastDts = dts;
			this.#append(sample, dts, this.#nominal);
		}
		this.#held = [];
		this.#times = [];
		this.#lastDts = Number.NEGATIVE_INFINITY;
		this.#write();
		this.#newest = Number.NEGATIVE_INFINITY;
	}

	#write(): void {
		if (this.#fragment.length === 0) return;
		this.#ops.push({ append: fragment(++this.#sequence, this.#fragment) });
		this.#fragment = [];
		this.#pump();
	}

	#append(sample: Held, dts: number, duration: number): void {
		const base = this.#base ?? 0;
		if (sample.keyframe) {
			this.#keyframes.push((sample.pts - base) / TIMESCALE);
			if (this.#jump) {
				this.#jump = false;
				this.#resumeAt = (sample.pts - base) / TIMESCALE;
			}
		}
		if (sample.keyframe || sample.pts > this.#newest) this.#write();
		this.#newest = Math.max(this.#newest, sample.pts);
		this.#fragment.push({
			data: sample.data,
			keyframe: sample.keyframe,
			dts: dts - base,
			pts: sample.pts - base,
			duration,
		});
		// Nothing shows out of order in AV1, so a frame needn't wait for the next to close its fragment.
		if (this.#codec.startsWith("av01.")) this.#write();
	}

	// One operation runs on a source buffer at a time. Appends that queued up behind one go in together.
	#pump(): void {
		const buffer = this.#buffer;
		if (!buffer || buffer.updating || this.#source?.readyState !== "open") return;
		const op = this.#ops.shift();
		if (!op) return;
		try {
			if ("remove" in op) {
				const [start, end] = op.remove;
				if (end > start) buffer.remove(start, end);
				if (!buffer.updating) this.#pump();
				return;
			}
			const parts = [op.append];
			for (let next = this.#ops[0]; next && "append" in next; next = this.#ops[0]) {
				parts.push(next.append);
				this.#ops.shift();
			}
			let data = parts[0];
			if (parts.length > 1) {
				data = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
				let offset = 0;
				for (const part of parts) {
					data.set(part, offset);
					offset += part.length;
				}
			}
			try {
				buffer.appendBuffer(data as Uint8Array<ArrayBuffer>);
			} catch (err) {
				if ((err as Error).name !== "QuotaExceededError") throw err;
				const until = this.#trimEnd(QUOTA_KEEP);
				if (until === undefined) throw err;
				this.#ops.unshift({ remove: [0, until] }, { append: data });
				this.#pump();
			}
		} catch (err) {
			this.#fail(err);
		}
	}

	// Where removing what's more than `keep` seconds behind the playhead may end: the start of a group, and never
	// past the one playing, since a removal takes every frame up to the next keyframe.
	#trimEnd(keep: number): number | undefined {
		const limit = this.#props.element.currentTime - keep;
		let end: number | undefined;
		for (const keyframe of this.#keyframes) {
			if (keyframe > limit) break;
			end = keyframe;
		}
		if (end === undefined) return undefined;
		const from = end;
		this.#keyframes = this.#keyframes.filter((keyframe) => keyframe >= from);
		return end;
	}

	// The start of the group `time` is in, or of the data when that's unknown.
	#keyframeBefore(time: number): number {
		let found = this.#keyframes[0] ?? time;
		for (const keyframe of this.#keyframes) {
			if (keyframe > time) break;
			found = keyframe;
		}
		return found;
	}

	#clear(): void {
		this.#ops = [];
		this.#keyframes = [];
		this.#held = [];
		this.#times = [];
		this.#lastDts = Number.NEGATIVE_INFINITY;
		this.#fragment = [];
		this.#newest = Number.NEGATIVE_INFINITY;
		this.#needKey = true;
		this.#jump = false;
		this.#resumeAt = undefined;
		this.#holdAt = undefined;
		this.#lagging = 0;
		this.#late = [];
		const buffer = this.#buffer;
		if (!buffer || this.#source?.readyState !== "open") return;
		try {
			// Ends an append in flight and the fragment it was partway through.
			buffer.abort();
		} catch {
			// A removal in flight can't be aborted, and the one queued here follows it.
		}
		this.#ops.push({ remove: [0, Number.POSITIVE_INFINITY] });
		this.#pump();
	}

	reset(): void {
		if (this.state === "closed") return;
		this.#generation++;
		this.#clear();
		this.state = "unconfigured";
	}

	// Whether the element has shown too few of its frames for a while, counted once a second.
	#behind(): boolean {
		const video = this.#props.element;
		const quality = video.getVideoPlaybackQuality();
		const shown = quality.totalVideoFrames - quality.droppedVideoFrames;
		// A display shows no more than its refresh rate, and some browsers count the rest as dropped.
		const due = Math.min(60, (TIMESCALE / this.#nominal) * video.playbackRate);
		const playing = !video.paused && !video.seeking && this.#holdAt === undefined;
		this.#lagging = playing && shown - this.#shown < due * LAG_SHARE ? this.#lagging + 1 : 0;
		this.#shown = shown;
		if (this.#lagging === 0) this.#late = [];
		if (this.#lagging < LAG_SECONDS || performance.now() - this.#laggedAt < LAG_REST_MS) return false;
		this.#lagging = 0;
		this.#laggedAt = performance.now();
		return true;
	}

	// Whether the lag just found was the element running short of frames rather than decoding too slowly.
	#starved(): boolean {
		const late = this.#late.sort((a, b) => a - b);
		this.#late = [];
		return late.length > 0 && late[late.length >> 1] < SLOW_BEHIND;
	}

	#seek(time: number, force = false): void {
		const now = performance.now();
		if (!force && now - this.#soughtAt < SEEK_GAP_MS) return;
		this.#soughtAt = now;
		this.#props.element.currentTime = time;
	}

	#tick(): void {
		if (this.state === "closed") return;
		this.#pump();
		const video = this.#props.element;
		const now = this.#props.sync.now();
		const buffered = video.buffered;
		if (now === undefined || this.#base === undefined || buffered.length === 0) return;

		if (++this.#ticks % TRIM_EVERY === 0) {
			const until = this.#trimEnd(KEEP_BEHIND);
			if (until !== undefined && until > buffered.start(0)) {
				this.#ops.push({ remove: [0, until] });
				this.#pump();
			}
		}

		if (this.#ticks % (1000 / TICK_MS) === 0 && this.#behind()) {
			this.#jump = true;
			this.#props.lagged(this.#starved());
		}

		const want = (now * 1000 - this.#base) / TIMESCALE;
		// The keyframe to skip to is in: playback moves there, and waits for the clock if it got there first, which
		// gives the decoder the head start the frame arrived with.
		if (this.#resumeAt !== undefined && rangeAt(buffered, this.#resumeAt) >= 0) {
			this.#holdAt = this.#resumeAt;
			this.#resumeAt = undefined;
			this.#late = [];
			this.#seek(this.#holdAt, true);
		}
		const at = video.currentTime;
		const hold = this.#holdAt ?? buffered.start(0);
		if (want < hold) {
			// The clock hasn't come up to the data yet, whose first picture shows meanwhile.
			if (!video.paused) video.pause();
			if (Math.abs(at - hold) > 0.001 && !video.seeking) this.#seek(hold, true);
			this.#heldAt = performance.now();
			return;
		}
		this.#holdAt = undefined;

		// Where the clock is when that is buffered, and otherwise where the data picks up again past it.
		let target: number | undefined;
		if (rangeAt(buffered, want) >= 0) {
			target = want;
		} else {
			for (let i = 0; i < buffered.length && target === undefined; i++) {
				if (buffered.start(i) > want) target = buffered.start(i);
			}
		}

		const index = rangeAt(buffered, at);
		const diff = want - at;
		if (!video.seeking && index >= 0 && performance.now() - Math.max(this.#soughtAt, this.#heldAt) > SETTLE_MS) {
			// A playhead at the end of what's buffered waits for frames, however far behind the clock that leaves it.
			this.#late.push(buffered.end(index) - at < STARVED_AHEAD ? 0 : diff);
			if (this.#late.length > (LAG_SECONDS * 1000) / TICK_MS) this.#late.shift();
		}
		let rate = this.#props.sync.clockRate;
		if (
			diff > MAX_DRIFT ||
			(index < 0 && target !== undefined && target - this.#keyframeBefore(target) > MAX_DRIFT)
		) {
			// Too far behind to play up to the clock, and a seek would decode from the last keyframe to get there,
			// by which time the clock has moved on as far again. The next keyframe is where it gets back on.
			if (this.#resumeAt === undefined) this.#jump = true;
			if (index < 0 && !video.seeking) this.#seek(buffered.start(0));
		} else if (index < 0 || diff < -MAX_DRIFT) {
			if (target !== undefined && !video.seeking) this.#seek(target);
		} else if (target !== undefined && buffered.end(index) - at < 0.05 && rangeAt(buffered, target) !== index) {
			// Played out to a gap, which a skipped group leaves.
			this.#seek(target);
		} else {
			rate = Math.min(MAX_RATE, Math.max(MIN_RATE, rate + Math.min(diff, (CATCH_UP_FPS * this.#nominal) / TIMESCALE)));
		}
		if (Math.abs(rate - video.playbackRate) > 0.004) video.playbackRate = rate;
		if (video.paused) video.play().catch(() => {});
	}

	/** Frames the element has shown and dropped so far. */
	quality(): { shown: number; dropped: number } {
		const quality = this.#props.element.getVideoPlaybackQuality();
		return { shown: quality.totalVideoFrames - quality.droppedVideoFrames, dropped: quality.droppedVideoFrames };
	}

	// The first failure starts over with a new media source at the next keyframe; a second gives the stream up.
	#fail(cause: unknown): void {
		if (this.state === "closed") return;
		if (!this.#rebuilt) {
			console.warn("moq-watch: rebuilding the media source", cause);
			this.#rebuilt = true;
			this.#ops = [];
			this.#keyframes = [];
			this.#held = [];
			this.#times = [];
			this.#lastDts = Number.NEGATIVE_INFINITY;
			this.#fragment = [];
			this.#newest = Number.NEGATIVE_INFINITY;
			this.#config = undefined;
			this.#needKey = true;
			this.#jump = false;
			this.#resumeAt = undefined;
			this.#holdAt = undefined;
			this.#lagging = 0;
			this.#late = [];
			this.#attach();
			return;
		}
		this.#props.failed();
		this.close();
		this.#error(new DOMException(`media source failed: ${String(cause)}`, "EncodingError"));
	}

	/** Stops feeding and playing. The element keeps its last picture until {@link release} or another decoder. */
	close(): void {
		if (this.state === "closed") return;
		this.state = "closed";
		this.#generation++;
		clearInterval(this.#timer);
		this.#listening.abort();
		this.#ops = [];
		this.#props.element.pause();
		if (this.#url) URL.revokeObjectURL(this.#url);
	}
}

function same(a: Uint8Array, b: Uint8Array | undefined): boolean {
	if (!b || a.length !== b.length) return false;
	for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
	return true;
}
