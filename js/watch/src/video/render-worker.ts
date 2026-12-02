import { backing, Ladder, type Size } from "./backing";
import { canvasPresentationTransform } from "./presentation";
import { GlPainter } from "./render-gl";
import type { Message } from "./render-host";

const performance = globalThis.performance;

// Firefox paints a VideoFrame on a 2D canvas too slowly for a large or fast picture.
const useGl = navigator.userAgent.includes("Firefox");

let ctx: OffscreenCanvasRenderingContext2D | null = null;
let gl: GlPainter | undefined;
let display: Size | undefined;
let box: Size | undefined;
const ladder = new Ladder();

function clear(target: OffscreenCanvasRenderingContext2D) {
	target.fillStyle = "#000";
	target.fillRect(0, 0, target.canvas.width, target.canvas.height);
}

function fit() {
	const canvas = gl?.canvas ?? ctx?.canvas;
	if (!canvas || !display) return;
	const size = backing(display, box, ladder.scale);
	const resized = canvas.width !== size.width || canvas.height !== size.height;
	if (gl) {
		gl.smooth = ladder.smooth;
		if (!resized) return;
		canvas.width = size.width;
		canvas.height = size.height;
		gl.repaint();
		return;
	}
	if (!ctx) return;
	if (resized) {
		// Resizing clears the canvas, and a paused stream sends no frame to fill it again.
		const last = canvas.width > 0 && canvas.height > 0 ? canvas.transferToImageBitmap() : undefined;
		canvas.width = size.width;
		canvas.height = size.height;
		if (last) {
			ctx.drawImage(last, 0, 0, size.width, size.height);
			last.close();
		}
	}
	// Resizing also resets the context's state.
	ctx.imageSmoothingEnabled = ladder.smooth;
}

function draw2d(target: OffscreenCanvasRenderingContext2D, frame: VideoFrame, rotation?: number, flip?: boolean) {
	target.save();
	// An unrotated frame covers the canvas, and clearing a 4K one first costs Chromium about 10ms.
	if (rotation) clear(target);
	if (!rotation) {
		if (flip) {
			target.scale(-1, 1);
			target.translate(-target.canvas.width, 0);
		}
		target.drawImage(frame, 0, 0, target.canvas.width, target.canvas.height);
	} else {
		const transform = canvasPresentationTransform(target.canvas, { rotation, flip });
		target.setTransform(...transform.matrix);
		target.drawImage(frame, 0, 0, transform.source.width, transform.source.height);
	}
	target.restore();
}

async function paint(frame: VideoFrame, rotation?: number, flip?: boolean) {
	try {
		if (!gl && !ctx) return;
		const start = performance.now();
		if (gl) await gl.draw(frame, rotation, flip);
		else if (ctx) draw2d(ctx, frame, rotation, flip);
		if (ladder.record(performance.now() - start)) fit();
	} catch (err) {
		console.error("moq-watch: paint failed", err);
	} finally {
		frame.close();
		// The host sends nothing more until this arrives, so it goes out even when the draw throws.
		self.postMessage({ type: "drawn" });
	}
}

self.onmessage = (event: MessageEvent<Message>) => {
	const msg = event.data;
	switch (msg.type) {
		case "init":
			if (useGl) gl = GlPainter.create(msg.canvas);
			if (!gl) ctx = msg.canvas.getContext("2d", { alpha: false });
			break;
		case "resize":
			// A new picture or player size costs differently to paint, so the ladder starts over.
			if (
				display?.width !== msg.display.width ||
				display?.height !== msg.display.height ||
				box?.width !== msg.box?.width ||
				box?.height !== msg.box?.height
			)
				ladder.reset();
			display = msg.display;
			box = msg.box;
			fit();
			break;
		case "clear":
			if (gl) gl.clear();
			else if (ctx) clear(ctx);
			break;
		case "frame":
			void paint(msg.frame, msg.rotation, msg.flip);
			break;
	}
};
