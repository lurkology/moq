import type * as Catalog from "@moq/hang/catalog";
import type { Size } from "./backing";
import RenderWorker from "./render-worker.ts?worklet";

/** Messages from a {@link RenderHost} to its worker. */
export type Message =
	| { type: "init"; canvas: OffscreenCanvas }
	| { type: "resize"; display: Size; box?: Size }
	| { type: "clear" }
	| { type: "frame"; frame: VideoFrame; rotation?: number; flip?: boolean };

// A canvas hands over its control once, so its worker outlives any one Renderer and goes with the canvas.
const hosts = new WeakMap<HTMLCanvasElement, RenderHost>();
const workers = new FinalizationRegistry<Worker>((worker) => worker.terminate());

/**
 * Paints frames on a canvas from a worker through an OffscreenCanvas.
 *
 * Drawing a VideoFrame can cost more than a frame interval: Firefox converts a software-decoded 4K frame on the CPU
 * every time one is read, about 25ms. On the main thread that starves everything else on the page; here it only
 * costs frames. A draw in flight holds the next frame back, and a newer one replaces it, so a slow draw drops frames
 * rather than falling behind.
 */
export class RenderHost {
	#worker: Worker;
	#busy = false;
	// Set when the worker failed: frames are dropped rather than queued on a worker that won't answer.
	#failed = false;
	#pending?: { frame: VideoFrame; video?: Catalog.Video };
	#display?: Size;
	#box?: Size;

	private constructor(canvas: HTMLCanvasElement) {
		// the worker first: a canvas whose control went to a worker that failed to start can't fall back to a context
		this.#worker = new Worker(RenderWorker, { type: "module" });
		const offscreen = canvas.transferControlToOffscreen();
		this.#worker.onerror = (event) => {
			console.error("moq-watch: render worker failed", event.message);
			this.#failed = true;
			this.#busy = false;
			this.#pending?.frame.close();
			this.#pending = undefined;
		};
		this.#worker.onmessage = () => {
			this.#busy = false;
			const next = this.#pending;
			this.#pending = undefined;
			if (next) this.draw(next.frame, next.video);
		};
		this.#post({ type: "init", canvas: offscreen }, [offscreen]);
		workers.register(canvas, this.#worker);
	}

	/**
	 * The host for `canvas`, made on first use. Undefined where the browser can't render from a worker, or the
	 * canvas already has a context of its own, so the caller draws on the main thread.
	 */
	static for(canvas: HTMLCanvasElement): RenderHost | undefined {
		const existing = hosts.get(canvas);
		if (existing) return existing;
		if (typeof Worker === "undefined" || typeof canvas.transferControlToOffscreen !== "function") return;
		try {
			const host = new RenderHost(canvas);
			hosts.set(canvas, host);
			return host;
		} catch (err) {
			console.warn("moq-watch: rendering on the main thread", err);
			return;
		}
	}

	/** Sizes the canvas for a `display` picture shown in `box`, in device pixels; the worker picks the scale. */
	resize(display: Size, box?: Size) {
		const same = (a?: Size, b?: Size) => a?.width === b?.width && a?.height === b?.height;
		if (same(display, this.#display) && same(box, this.#box)) return;
		this.#display = display;
		this.#box = box;
		this.#post({ type: "resize", display, box });
	}

	/** Takes ownership of `frame`. */
	draw(frame: VideoFrame, video?: Catalog.Video) {
		if (this.#failed) {
			frame.close();
			return;
		}
		if (this.#busy) {
			this.#pending?.frame.close();
			this.#pending = { frame, video };
			return;
		}
		this.#busy = true;
		this.#post({ type: "frame", frame, rotation: video?.rotation, flip: video?.flip }, [frame]);
	}

	clear() {
		this.#pending?.frame.close();
		this.#pending = undefined;
		this.#post({ type: "clear" });
	}

	#post(msg: Message, transfer: Transferable[] = []) {
		this.#worker.postMessage(msg, transfer);
	}
}
