import { canvasPresentationTransform } from "./presentation";
import type { Message } from "./render-host";

let ctx: OffscreenCanvasRenderingContext2D | null = null;

function clear(target: OffscreenCanvasRenderingContext2D) {
	target.fillStyle = "#000";
	target.fillRect(0, 0, target.canvas.width, target.canvas.height);
}

self.onmessage = (event: MessageEvent<Message>) => {
	const msg = event.data;
	switch (msg.type) {
		case "init":
			ctx = msg.canvas.getContext("2d");
			break;
		case "resize":
			if (!ctx) break;
			ctx.canvas.width = msg.width;
			ctx.canvas.height = msg.height;
			break;
		case "clear":
			if (ctx) clear(ctx);
			break;
		case "frame": {
			const { frame, rotation, flip } = msg;
			try {
				if (!ctx) break;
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
			} finally {
				frame.close();
				// The host sends nothing more until this arrives, so it goes out even when the draw throws.
				self.postMessage({ type: "drawn" });
			}
			break;
		}
	}
};
