import type * as Catalog from "@moq/hang/catalog";
import { Time } from "@moq/net";
import { Effect, type Getter, getter, type Inputs, type Readonlys, readonlys, Signal } from "@moq/signals";
import type { Size } from "./backing";
import type { Decoder } from "./decoder";
import { isPlaceholder } from "./element-decoder";
import { canvasPresentationTransform } from "./presentation";
import { RenderHost } from "./render-host";

const performance = globalThis.performance;

// The compositor shows a drawn canvas on its next frame: one at 60 Hz.
const COMPOSITE_MS = 16;
const PRESENTED_SAMPLES = 60;
const PRESENTED_STEP_MS = 10;

// Frames held for the coming refreshes; the oldest goes once a source outruns the display.
const QUEUE = 2;

// A painter that drops this share of the frames that came due, each second for this many in a row, can't keep up,
// and the stream goes to the decoder's element. Its first seconds, which run slow, count too, so it's a while.
const SLOW_SHARE = 0.15;
const SLOW_SECONDS = 4;
const SLOW_MIN_FPS = 20;

// Fraction of the canvas that must intersect the viewport before it counts as visible.
const INTERSECTION_THRESHOLD = 0.01;

/**
 * Controls when video is downloaded relative to the canvas position.
 *
 * - `"never"`: never download video.
 * - `"always"`: always download video, regardless of the canvas position or tab visibility.
 * - a CSS length (`"0px"`, `"200px"`, `"100%"`, ...): download while the canvas is within
 *   that distance of the viewport (used as the {@link IntersectionObserver} `rootMargin`) and
 *   the tab is visible. `"0px"` means strictly on screen; larger values pre-warm the video
 *   before it scrolls in.
 */
export type Visible = "never" | "always" | (string & {});

export type RendererInput = {
	canvas: Getter<HTMLCanvasElement | undefined>;

	// When video is downloaded relative to the canvas position. See {@link Visible}. Defaults to "20%".
	visible: Getter<Visible>;
};

/** Constructor properties for {@link Renderer}. */
export type RendererProps = Inputs<RendererInput> & {
	/** Decoder supplying video frames. */
	decoder: Decoder;
};

type RendererOutput = {
	// The most recently rendered frame, updated after each rAF paint.
	frame: Signal<VideoFrame | undefined>;

	// The media timestamp of the most recently rendered frame.
	timestamp: Signal<Time.Milli | undefined>;

	// How many frames have reached the screen. `timestamp` also moves for a frame a busy painter then drops.
	drawn: Signal<number>;

	// Whether the canvas should currently download per the configured distance and tab focus.
	// The owner combines this with `paused` to drive the decoder's `enabled` input.
	visible: Signal<boolean>;
};

// An component to render a video to a canvas.
export class Renderer {
	readonly decoder: Decoder;

	readonly in: Readonlys<RendererInput>;

	readonly #out: RendererOutput = {
		frame: new Signal<VideoFrame | undefined>(undefined),
		timestamp: new Signal<Time.Milli | undefined>(undefined),
		drawn: new Signal(0),
		visible: new Signal(false),
	};
	readonly out = readonlys(this.#out);

	#ctx = new Signal<CanvasRenderingContext2D | RenderHost | undefined>(undefined);
	// Frames that came due since the last paint, oldest first, and the decoder frame last queued. A source on the
	// display's own rate, released by timers in phase with the refresh, lands two frames in one refresh and none in
	// the next; painting only the newest then drops every third frame for the whole session. One per refresh, oldest
	// first, keeps it even for at most a refresh more latency, which the presentation latency carries to the audio.
	#queue: { frame: VideoFrame; due: number }[] = [];
	#queued?: VideoFrame;
	// Recent due-to-drawn times, and their median plus a compositor frame once it settles.
	#drawn: number[] = [];
	#presentation = new Signal<Time.Milli | undefined>(undefined);
	// The canvas's laid out size in device pixels.
	#box = new Signal<Size | undefined>(undefined);
	// Frames that came due, and those dropped because the painter was still on an earlier one.
	#due = 0;
	#dropped = 0;
	#signals = new Effect();

	constructor(props: RendererProps) {
		this.decoder = props.decoder;
		this.in = {
			canvas: getter(props?.canvas),
			visible: getter(props?.visible ?? "20%"),
		};

		this.#signals.cleanup(this.decoder.sync.registerPresentation(this.#presentation));
		this.#signals.run((effect) => {
			const ctx = effect.get(this.#ctx);
			if (!(ctx instanceof RenderHost)) return;
			ctx.ondrawn = (ms) => this.#presented(ms);
			effect.cleanup(() => {
				ctx.ondrawn = undefined;
			});
		});

		this.#signals.run((effect) => {
			const canvas = effect.get(this.in.canvas);
			this.#ctx.set(canvas ? (RenderHost.for(canvas) ?? canvas.getContext("2d") ?? undefined) : undefined);
		});

		this.#signals.run(this.#runVisible.bind(this));
		this.#signals.run(this.#runBox.bind(this));
		this.#signals.run(this.#runRender.bind(this));
		this.#signals.run(this.#runResize.bind(this));
		this.#signals.run(this.#runElement.bind(this));
		this.#signals.run(this.#runSlow.bind(this));
	}

	// Lays the decoder's element over the canvas, whose offset parent is the box both fill.
	#runElement(effect: Effect) {
		const canvas = effect.get(this.in.canvas);
		const element = effect.get(this.decoder.out.element);
		if (!canvas || !element) return;

		// No background: until the compositor has the element's first frame, the canvas shows through with its last.
		element.style.cssText =
			"position:absolute;inset:0;width:100%;height:100%;object-fit:contain;pointer-events:none";
		// Firefox lays its own picture-in-picture toggle over a video, pointer-events or not, and it takes the clicks
		// meant for the controls drawn there.
		element.disablePictureInPicture = true;
		element.setAttribute("disablepictureinpicture", "");
		canvas.after(element);
		this.#presentation.set(Time.Milli(COMPOSITE_MS));

		// The element counts what it shows itself.
		let shown = element.getVideoPlaybackQuality();
		effect.interval(() => {
			const quality = element.getVideoPlaybackQuality();
			const frames =
				quality.totalVideoFrames -
				quality.droppedVideoFrames -
				(shown.totalVideoFrames - shown.droppedVideoFrames);
			shown = quality;
			if (frames > 0) this.#out.drawn.update((count) => count + frames);
		}, 1000);

		effect.cleanup(() => {
			element.remove();
		});
	}

	#runSlow(effect: Effect) {
		const ctx = effect.get(this.#ctx);
		if (!(ctx instanceof RenderHost) || effect.get(this.decoder.out.element)) return;

		let due = this.#due;
		let dropped = this.#dropped + ctx.dropped;
		let slow = 0;
		effect.interval(() => {
			const frames = this.#due - due;
			const lost = this.#dropped + ctx.dropped - dropped;
			due += frames;
			dropped += lost;
			// A hidden page runs no frames, which says nothing of the painter.
			slow = !document.hidden && frames >= SLOW_MIN_FPS && lost >= frames * SLOW_SHARE ? slow + 1 : 0;
			if (slow < SLOW_SECONDS) return;
			slow = 0;
			if (this.decoder.preferElement())
				console.debug("moq-watch: the painter can't keep up, playing through MSE");
		}, 1000);
	}

	#presented(ms: number) {
		this.#out.drawn.update((count) => count + 1);
		this.#drawn.push(ms);
		if (this.#drawn.length < PRESENTED_SAMPLES) return;
		const median = this.#drawn.sort((a, b) => a - b)[this.#drawn.length >> 1];
		this.#drawn = [];
		const latency = Time.Milli(Math.round(median + COMPOSITE_MS));
		const current = this.#presentation.peek();
		// Every change moves the audio, so small ones are let go.
		if (current === undefined || Math.abs(latency - current) >= PRESENTED_STEP_MS) this.#presentation.set(latency);
	}

	#runResize(effect: Effect) {
		const values = effect.getAll([this.#ctx, this.decoder.out.display]);
		if (!values) return; // Keep current canvas size until we have new dimensions
		const [ctx, display] = values;
		const box = effect.get(this.#box);

		if (ctx instanceof RenderHost) {
			ctx.resize(display, box);
			return;
		}
		const canvas = ctx.canvas;

		// Only update if dimensions actually changed (setting canvas.width/height clears the canvas)
		// TODO I thought the signals library would prevent this, but I'm too lazy to investigate.
		if (canvas.width !== display.width || canvas.height !== display.height) {
			canvas.width = display.width;
			canvas.height = display.height;
		}
	}

	#runBox(effect: Effect): void {
		const canvas = effect.get(this.in.canvas);
		if (!canvas || typeof ResizeObserver === "undefined") return;

		const observer = new ResizeObserver((entries) => {
			const entry = entries[entries.length - 1];
			const device = entry.devicePixelContentBoxSize?.[0];
			const css = entry.contentBoxSize?.[0];
			const width = device ? device.inlineSize : Math.round((css?.inlineSize ?? 0) * devicePixelRatio);
			const height = device ? device.blockSize : Math.round((css?.blockSize ?? 0) * devicePixelRatio);
			// A hidden canvas keeps the size it had.
			if (width <= 0 || height <= 0) return;
			const current = this.#box.peek();
			if (current?.width === width && current.height === height) return;
			this.#box.set({ width, height });
		});
		try {
			observer.observe(canvas, { box: "device-pixel-content-box" });
		} catch {
			// Safari has no device-pixel-content-box.
			observer.observe(canvas);
		}
		effect.cleanup(() => observer.disconnect());
	}

	// Track whether the canvas should currently download per the configured distance and tab focus.
	#runVisible(effect: Effect): void {
		const visible = effect.get(this.in.visible);

		// "never" forces the check off; "always" forces it on regardless of viewport or tab state.
		if (visible === "never") {
			this.#out.visible.set(false);
			return;
		}

		if (visible === "always") {
			this.#out.visible.set(true);
			effect.cleanup(() => this.#out.visible.set(false));
			return;
		}

		// A distance gates on the viewport (used as the rootMargin) and the tab being visible.
		const canvas = effect.get(this.in.canvas);
		if (!canvas) {
			this.#out.visible.set(false);
			return;
		}

		let intersecting = false;
		const update = () => {
			this.#out.visible.set(intersecting && !document.hidden);
		};

		const callback = (entries: IntersectionObserverEntry[]) => {
			for (const entry of entries) {
				intersecting = entry.isIntersecting;
				update();
			}
		};

		// `visible` is a CSS length, but the programmatic API accepts arbitrary strings. An
		// invalid rootMargin throws a SyntaxError, so fall back to the default margin.
		let observer: IntersectionObserver;
		try {
			observer = new IntersectionObserver(callback, { threshold: INTERSECTION_THRESHOLD, rootMargin: visible });
		} catch {
			console.warn(`moq-watch: invalid visible margin "${visible}", using "0px"`);
			observer = new IntersectionObserver(callback, { threshold: INTERSECTION_THRESHOLD });
		}

		update();
		effect.event(document, "visibilitychange", update);
		observer.observe(canvas);
		effect.cleanup(() => observer.disconnect());
		effect.cleanup(() => this.#out.visible.set(false));
	}

	#runRender(effect: Effect) {
		const ctx = effect.get(this.#ctx);
		if (!ctx) return;

		const frame = effect.get(this.decoder.out.frame);
		const video = effect.get(this.decoder.source.out.catalog);

		if (!frame) {
			this.#flush();
		} else if (frame !== this.#queued) {
			this.#queue.push({ frame: frame.clone(), due: performance.now() });
			this.#due++;
			while (this.#queue.length > QUEUE) this.#queue.shift()?.frame.close();
		}
		this.#queued = frame;

		// Request a callback to render the frame based on the monitor's refresh rate.
		// Always render, even when paused (to show last frame).
		let animate: number | undefined;
		const present = () => {
			animate = undefined;
			if (!frame) {
				this.#render(ctx, undefined, video);
				this.#out.frame.update((current) => {
					current?.close();
					return undefined;
				});
				this.#out.timestamp.set(undefined);
				return;
			}

			// A painter still busy with the last frame can't take one per refresh: the oldest would wait behind it and
			// paint stale, a refresh or two apart at random (Firefox draws a software 4K frame in about 30 ms). It
			// gets the newest instead, as it did before the queue.
			if (ctx instanceof RenderHost && ctx.busy) {
				while (this.#queue.length > 1) {
					this.#queue.shift()?.frame.close();
					this.#dropped++;
				}
			}
			const next = this.#queue.shift();
			// Nothing new came due: a rerun for the canvas or the catalog (a rotation while paused) paints the current
			// frame again.
			if (!next) {
				this.#render(ctx, frame, video);
				return;
			}
			this.#render(ctx, next.frame, video, next.due);
			this.#out.frame.update((current) => {
				current?.close();
				return next.frame;
			});
			this.#out.timestamp.set(Time.Milli.fromMicro(next.frame.timestamp as Time.Micro));
			if (this.#queue.length > 0) animate = requestAnimationFrame(present);
		};
		animate = requestAnimationFrame(present);

		// Clean up any pending animation request.
		effect.cleanup(() => {
			if (animate !== undefined) cancelAnimationFrame(animate);
		});
	}

	#flush() {
		for (const queued of this.#queue) queued.frame.close();
		this.#queue = [];
	}

	#render(ctx: CanvasRenderingContext2D | RenderHost, frame?: VideoFrame, video?: Catalog.Video, due?: number) {
		// A placeholder carries only timing. Until the element has a picture of its own to lay over the canvas, the
		// last one drawn stays up.
		if (frame && isPlaceholder(frame)) return;

		if (ctx instanceof RenderHost) {
			if (frame) ctx.draw(frame.clone(), video, due);
			else ctx.clear();
			return;
		}

		if (!frame) {
			// Clear canvas when no frame
			ctx.fillStyle = "#000";
			ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
			return;
		}

		// Prepare background and transformations for this draw
		ctx.save();
		ctx.fillStyle = "#000";
		ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

		// Apply rotation and horizontal flip from the video config.
		if (!video?.rotation) {
			if (video?.flip) {
				ctx.scale(-1, 1);
				ctx.translate(-ctx.canvas.width, 0);
			}
			ctx.drawImage(frame, 0, 0, ctx.canvas.width, ctx.canvas.height);
		} else {
			const transform = canvasPresentationTransform(ctx.canvas, video);
			ctx.setTransform(...transform.matrix);
			ctx.drawImage(frame, 0, 0, transform.source.width, transform.source.height);
		}
		ctx.restore();
		if (due !== undefined) this.#presented(performance.now() - due);
	}

	// Close the track and all associated resources.
	close() {
		this.#flush();
		this.#out.frame.update((current) => {
			current?.close();
			return undefined;
		});
		this.#out.timestamp.set(undefined);
		this.#signals.close();
	}
}
