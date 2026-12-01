import { backing, Ladder, type Size } from "./backing";
import { canvasPresentationTransform } from "./presentation";
import type { Message } from "./render-host";

const performance = globalThis.performance;

let ctx: OffscreenCanvasRenderingContext2D | null = null;
let display: Size | undefined;
let box: Size | undefined;
const ladder = new Ladder();

function clear(target: OffscreenCanvasRenderingContext2D) {
	target.fillStyle = "#000";
	target.fillRect(0, 0, target.canvas.width, target.canvas.height);
}

function fit() {
	if (!ctx || !display) return;
	const canvas = ctx.canvas;
	const size = backing(display, box, ladder.scale);
	if (canvas.width !== size.width || canvas.height !== size.height) {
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

self.onmessage = (event: MessageEvent<Message>) => {
	const msg = event.data;
	switch (msg.type) {
		case "init":
			ctx = msg.canvas.getContext("2d", { alpha: false });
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
			if (ctx) clear(ctx);
			break;
		case "frame": {
			const { frame, rotation, flip } = msg;
			try {
				if (!ctx) break;
				const start = performance.now();
				ctx.save();
				// An unrotated frame covers the canvas, and clearing a 4K one first costs Chromium about 10ms.
				if (rotation) clear(ctx);
				if (!rotation) {
					if (flip) {
						ctx.scale(-1, 1);
						ctx.translate(-ctx.canvas.width, 0);
					}
					ctx.drawImage(frame, 0, 0, ctx.canvas.width, ctx.canvas.height);
				} else {
					const transform = canvasPresentationTransform(ctx.canvas, { rotation, flip });
					ctx.setTransform(...transform.matrix);
					ctx.drawImage(frame, 0, 0, transform.source.width, transform.source.height);
				}
				ctx.restore();
				if (ladder.record(performance.now() - start)) fit();
			} finally {
				frame.close();
				// The host sends nothing more until this arrives, so it goes out even when the draw throws.
				self.postMessage({ type: "drawn" });
			}
			break;
		}
	}
};
