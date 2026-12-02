import { canvasPresentationTransform } from "./presentation";

const Kind = { Planar: 0, Biplanar: 1, Rgb: 2 } as const;
type Kind = (typeof Kind)[keyof typeof Kind];

const VERTEX = `#version 300 es
uniform mat3 place;
out vec2 uv;
void main() {
	vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
	uv = corner;
	gl_Position = vec4((place * vec3(corner, 1.0)).xy, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D plane0, plane1, plane2;
uniform int kind;
uniform mat3 toRgb;
uniform vec3 zero;
in vec2 uv;
out vec4 color;
void main() {
	if (kind == ${Kind.Rgb}) {
		color = vec4(texture(plane0, uv).rgb, 1.0);
		return;
	}
	vec2 chroma = kind == ${Kind.Biplanar} ? texture(plane1, uv).rg : vec2(texture(plane1, uv).r, texture(plane2, uv).r);
	color = vec4(toRgb * (vec3(texture(plane0, uv).r, chroma) - zero), 1.0);
}`;

// How far each 8-bit YUV format's chroma is subsampled across and down.
const CHROMA: Record<string, { kind: Kind; across: number; down: number }> = {
	I420: { kind: Kind.Planar, across: 2, down: 2 },
	I420A: { kind: Kind.Planar, across: 2, down: 2 },
	I422: { kind: Kind.Planar, across: 2, down: 1 },
	I422A: { kind: Kind.Planar, across: 2, down: 1 },
	I444: { kind: Kind.Planar, across: 1, down: 1 },
	I444A: { kind: Kind.Planar, across: 1, down: 1 },
	NV12: { kind: Kind.Biplanar, across: 2, down: 2 },
};

// Kr and Kb of each matrix.
const LUMA: Record<string, [number, number]> = {
	bt709: [0.2126, 0.0722],
	bt470bg: [0.299, 0.114],
	smpte170m: [0.299, 0.114],
	"bt2020-ncl": [0.2627, 0.0593],
};

function conversion(frame: VideoFrame, height: number): { toRgb: number[]; zero: number[] } {
	const space = frame.colorSpace;
	const [kr, kb] = LUMA[space.matrix ?? ""] ?? (height > 576 ? LUMA.bt709 : LUMA.smpte170m);
	const kg = 1 - kr - kb;
	const luma = space.fullRange ? 1 : 255 / 219;
	const chroma = space.fullRange ? 1 : 255 / 224;
	return {
		// column-major
		toRgb: [
			luma,
			luma,
			luma,
			0,
			((-2 * kb * (1 - kb)) / kg) * chroma,
			2 * (1 - kb) * chroma,
			2 * (1 - kr) * chroma,
			((-2 * kr * (1 - kr)) / kg) * chroma,
			0,
		],
		zero: [space.fullRange ? 0 : 16 / 255, 128 / 255, 128 / 255],
	};
}

/**
 * Paints frames through WebGL, converting YUV to RGB in a shader.
 *
 * Firefox's 2D canvas converts a whole VideoFrame to RGB on the CPU for every drawImage, about 30 ms at 4K, and
 * its WebGL upload of a VideoFrame does the same. Copying the frame's planes out and uploading them as they are
 * costs a third of that.
 */
export class GlPainter {
	readonly canvas: OffscreenCanvas;
	#gl: WebGL2RenderingContext;
	#uniforms: Record<string, WebGLUniformLocation | null> = {};
	#buffer = new Uint8Array(0);
	#smooth = true;
	// Whether the textures hold a picture, and how it was last placed.
	#loaded = false;
	#rotation?: number;
	#flip?: boolean;
	// Bumped by a clear, so a frame still copying when it came isn't painted over it.
	#epoch = 0;
	// Set once copying planes out fails, after which frames go through the browser's own upload.
	#whole = false;

	private constructor(canvas: OffscreenCanvas, gl: WebGL2RenderingContext) {
		this.canvas = canvas;
		this.#gl = gl;
		this.#setup();
		canvas.addEventListener("webglcontextlost", (event) => event.preventDefault());
		canvas.addEventListener("webglcontextrestored", () => this.#setup());
	}

	static create(canvas: OffscreenCanvas): GlPainter | undefined {
		const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false });
		if (!gl) return;
		try {
			return new GlPainter(canvas, gl);
		} catch (err) {
			console.warn("moq-watch: WebGL painter failed", err);
			return;
		}
	}

	#setup() {
		const gl = this.#gl;
		this.#loaded = false;

		const program = gl.createProgram();
		for (const [type, source] of [
			[gl.VERTEX_SHADER, VERTEX],
			[gl.FRAGMENT_SHADER, FRAGMENT],
		] as const) {
			const shader = gl.createShader(type);
			if (!shader) throw new Error("no shader");
			gl.shaderSource(shader, source);
			gl.compileShader(shader);
			gl.attachShader(program, shader);
		}
		gl.linkProgram(program);
		if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
			throw new Error(gl.getProgramInfoLog(program) ?? "link failed");
		}
		gl.useProgram(program);
		for (const name of ["place", "kind", "toRgb", "zero"]) {
			this.#uniforms[name] = gl.getUniformLocation(program, name);
		}

		gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
		for (let unit = 0; unit < 3; unit++) {
			gl.activeTexture(gl.TEXTURE0 + unit);
			gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
			gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(1));
			gl.uniform1i(gl.getUniformLocation(program, `plane${unit}`), unit);
		}
		this.#filter();
		gl.clearColor(0, 0, 0, 1);
	}

	#filter() {
		const gl = this.#gl;
		const filter = this.#smooth ? gl.LINEAR : gl.NEAREST;
		for (let unit = 0; unit < 3; unit++) {
			gl.activeTexture(gl.TEXTURE0 + unit);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
		}
	}

	set smooth(smooth: boolean) {
		if (smooth === this.#smooth) return;
		this.#smooth = smooth;
		this.#filter();
	}

	/** Uploads `frame` and paints it, returning once the GPU has. The caller keeps ownership of the frame. */
	async draw(frame: VideoFrame, rotation?: number, flip?: boolean) {
		const epoch = this.#epoch;
		const format = CHROMA[frame.format ?? ""];
		let planes: PlaneLayout[] | undefined;
		if (format && !this.#whole) {
			try {
				const size = frame.allocationSize();
				if (this.#buffer.length < size) this.#buffer = new Uint8Array(size);
				planes = await frame.copyTo(this.#buffer);
			} catch (err) {
				console.warn("moq-watch: copying video planes failed", err);
				this.#whole = true;
			}
		}
		if (epoch !== this.#epoch) return;

		const gl = this.#gl;
		if (planes && format) {
			const width = frame.visibleRect?.width ?? frame.codedWidth;
			const height = frame.visibleRect?.height ?? frame.codedHeight;
			const across = Math.ceil(width / format.across);
			const down = Math.ceil(height / format.down);
			this.#plane(0, gl.R8, gl.RED, width, height, planes[0], 1);
			if (format.kind === Kind.Biplanar) {
				this.#plane(1, gl.RG8, gl.RG, across, down, planes[1], 2);
			} else {
				this.#plane(1, gl.R8, gl.RED, across, down, planes[1], 1);
				this.#plane(2, gl.R8, gl.RED, across, down, planes[2], 1);
			}
			const { toRgb, zero } = conversion(frame, height);
			gl.uniform1i(this.#uniforms.kind, format.kind);
			gl.uniformMatrix3fv(this.#uniforms.toRgb, false, toRgb);
			gl.uniform3fv(this.#uniforms.zero, zero);
		} else {
			gl.activeTexture(gl.TEXTURE0);
			gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
			gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, frame);
			gl.uniform1i(this.#uniforms.kind, Kind.Rgb);
		}

		this.#loaded = true;
		this.#rotation = rotation;
		this.#flip = flip;
		this.repaint();
		// Otherwise the draw is only queued, and frames pile up behind a GPU that can't keep up.
		gl.finish();
	}

	#plane(
		unit: number,
		internal: number,
		format: number,
		width: number,
		height: number,
		layout: PlaneLayout,
		bytes: number,
	) {
		const gl = this.#gl;
		gl.activeTexture(gl.TEXTURE0 + unit);
		gl.pixelStorei(gl.UNPACK_ROW_LENGTH, layout.stride / bytes);
		gl.texImage2D(
			gl.TEXTURE_2D,
			0,
			internal,
			width,
			height,
			0,
			format,
			gl.UNSIGNED_BYTE,
			this.#buffer,
			layout.offset,
		);
	}

	/** Paints the last frame again, as a resized canvas needs. */
	repaint() {
		const gl = this.#gl;
		const { width, height } = this.canvas;
		gl.viewport(0, 0, width, height);
		if (!this.#loaded) {
			gl.clear(gl.COLOR_BUFFER_BIT);
			return;
		}
		const { matrix, source } = canvasPresentationTransform(
			{ width, height },
			{ rotation: this.#rotation, flip: this.#flip },
		);
		const [a, b, c, d, e, f] = matrix;
		// The 2D transform takes the picture's corners to canvas pixels; this takes them on to clip space.
		gl.uniformMatrix3fv(this.#uniforms.place, false, [
			(2 * a * source.width) / width,
			(-2 * b * source.width) / height,
			0,
			(2 * c * source.height) / width,
			(-2 * d * source.height) / height,
			0,
			(2 * e) / width - 1,
			1 - (2 * f) / height,
			1,
		]);
		gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
	}

	clear() {
		this.#epoch++;
		this.#loaded = false;
		this.repaint();
	}
}
