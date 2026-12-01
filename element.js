import { m as e, t } from "./player-B-AQv_6M.js";
import * as n from "@moq/net";
import { Time as r } from "@moq/net";
import { Effect as i, Signal as a } from "@moq/signals";
//#region src/duration.ts
function o(e) {
	let t = /^(\d+(?:\.\d+)?)(ms|s)?$/.exec(e.trim());
	if (!t) return;
	let n = Number.parseFloat(t[1]);
	if (Number.isFinite(n)) return t[2] === void 0 ? n === 0 ? r.Milli.zero : void 0 : r.Milli(t[2] === "s" ? n * 1e3 : n);
}
function s(e) {
	return `${e}ms`;
}
//#endregion
//#region src/element.ts
var c = [
	"url",
	"name",
	"paused",
	"volume",
	"muted",
	"visible",
	"announced",
	"delay",
	"buffer",
	"reload",
	"latency",
	"latency-min",
	"jitter",
	"catalog-format",
	"captions"
];
function l(e) {
	let t = e?.trim();
	return t ? t === "never" || t === "always" || /^-?\d+(\.\d+)?(px|%)$/.test(t) ? t : /^-?\d+(\.\d+)?$/.test(t) ? `${t}px` : (console.warn(`moq-watch: invalid visible="${e}", expected "never", "always", or a CSS length like "200px"`), "20%") : "20%";
}
function u(e) {
	let t = e?.trim();
	if (!t || t === "auto") return "auto";
	if (t === "instant" || t === "adaptive") return t;
	let n = o(t);
	return n === void 0 ? (console.warn(`moq-watch: invalid delay="${e}", expected "auto", "adaptive", "instant", or a duration like "300ms"`), "auto") : n;
}
function d(e) {
	let t = e?.trim();
	if (!t) return n.Time.Milli.zero;
	let r = o(t);
	return r === void 0 ? (console.warn(`moq-watch: invalid buffer="${e}", expected a duration like "30s"`), n.Time.Milli.zero) : r;
}
function f(t) {
	if (t !== null) return e.find((e) => e === t);
}
function p(e, t) {
	if (e === null) return t;
	let n = e.trim().toLowerCase();
	return n !== "false" && n !== "0";
}
var m = new FinalizationRegistry((e) => e.close()), h = class extends HTMLElement {
	static observedAttributes = c;
	connection;
	player;
	broadcast;
	video;
	audio;
	renderer;
	emitter;
	text;
	textRenderer;
	sync;
	controls = {
		paused: new a(!1),
		volume: new a(.5),
		muted: new a(!1),
		visible: new a("20%"),
		delay: new a("auto"),
		buffer: new a(n.Time.Milli.zero),
		target: new a(void 0),
		captions: new a(void 0)
	};
	#e = new a(n.Path.empty());
	#t = new a(!0);
	#n = new a(void 0);
	#r = new a(void 0);
	#i = new a(void 0);
	#a = new a(void 0);
	#o;
	#s = new a(!1);
	#c = .5;
	signals = new i();
	constructor() {
		super(), m.register(this, this.signals), this.connection = new n.Connection({ enabled: this.#s }), this.signals.cleanup(() => this.connection.close()), this.player = new t({
			origin: this.connection.origin,
			probe: this.connection.probe,
			enabled: this.#s,
			name: this.#e,
			announced: this.#t,
			catalogFormat: this.#n,
			catalog: this.#r,
			canvas: this.#i,
			container: this.#a,
			...this.controls
		}), this.signals.cleanup(() => this.player.close()), this.broadcast = this.player.broadcast, this.video = this.player.video, this.audio = this.player.audio, this.renderer = this.player.renderer, this.emitter = this.player.emitter, this.text = this.player.text, this.textRenderer = this.player.textRenderer, this.sync = this.player.sync, this.signals.run((e) => {
			e.get(this.controls.muted) ? (this.#c = this.controls.volume.peek() || .5, this.controls.volume.set(0)) : this.controls.volume.peek() === 0 && this.controls.volume.set(this.#c);
		}), this.signals.run((e) => {
			let t = e.get(this.controls.volume);
			this.controls.muted.set(t === 0);
		});
		let e = () => {
			let e = this.querySelector("canvas") ?? void 0;
			!e && this.querySelector("video") && console.warn("moq-watch: rendering requires a <canvas> child; a <video> child does nothing."), this.#i.set(e);
		}, r = new MutationObserver(e);
		r.observe(this, {
			childList: !0,
			subtree: !0
		}), this.signals.cleanup(() => r.disconnect()), e(), this.signals.run((e) => {
			let t = e.get(this.connection.url);
			t ? this.setAttribute("url", t.toString()) : this.removeAttribute("url");
		}), this.signals.run((e) => {
			let t = e.get(this.#e);
			this.setAttribute("name", t.toString());
		}), this.signals.run((e) => {
			e.get(this.controls.muted) ? this.setAttribute("muted", "") : this.removeAttribute("muted");
		}), this.signals.run((e) => {
			e.get(this.controls.paused) ? this.setAttribute("paused", "") : this.removeAttribute("paused");
		}), this.signals.run((e) => {
			let t = e.get(this.controls.volume);
			this.setAttribute("volume", t.toString());
		}), this.signals.run((e) => {
			let t = e.get(this.controls.visible);
			this.setAttribute("visible", t);
		}), this.signals.run((e) => {
			let t = e.get(this.controls.delay);
			this.setAttribute("delay", typeof t == "number" ? s(t) : t);
		}), this.signals.run((e) => {
			this.setAttribute("buffer", s(e.get(this.controls.buffer)));
		});
		let i = (e, t) => {
			if (e <= 0 || t <= 0) return;
			let n = window.devicePixelRatio || 1;
			this.controls.target.update((r) => ({
				...r,
				width: Math.round(e * n),
				height: Math.round(t * n)
			}));
		}, a = new ResizeObserver((e) => {
			let t = e[0];
			t && i(t.contentRect.width, t.contentRect.height);
		});
		a.observe(this), this.signals.cleanup(() => a.disconnect());
		let o = this.getBoundingClientRect();
		i(o.width, o.height);
	}
	connectedCallback() {
		if (this.#s.set(!0), this.style.display = "block", this.style.position = "relative", !this.#o) {
			let e = document.createElement("div");
			e.style.position = "absolute", e.style.inset = "0", e.style.pointerEvents = "none", e.style.zIndex = "1", this.appendChild(e), this.#o = e, this.#a.set(e);
		}
	}
	disconnectedCallback() {
		this.#s.set(!1);
	}
	attributeChangedCallback(e, t, r) {
		if (t !== r) {
			if (e === "url") this.connection.url.set(r ? new URL(r) : void 0);
			else if (e === "name") this.#e.set(n.Path.from(r ?? ""));
			else if (e === "paused") this.controls.paused.set(p(r, !1));
			else if (e === "volume") {
				let e = r ? Number.parseFloat(r) : .5;
				this.controls.volume.set(e);
			} else if (e === "muted") this.controls.muted.set(p(r, !1));
			else if (e === "visible") this.controls.visible.set(l(r));
			else if (e === "announced") this.#t.set(p(r, !0));
			else if (e === "delay") this.controls.delay.set(u(r));
			else if (e === "buffer") this.controls.buffer.set(d(r));
			else if (e === "reload") console.warn("moq-watch: `reload` was renamed to `announced`");
			else if (e === "latency" || e === "latency-min" || e === "jitter") console.warn(`moq-watch: \`${e}\` is gone; use \`delay\` and \`buffer\``);
			else if (e === "catalog-format") this.#n.set(f(r));
			else if (e === "captions") this.controls.captions.set(r || void 0);
			else throw Error(`Invalid attribute: ${e}`);
		}
	}
	get url() {
		return this.connection.url.peek();
	}
	set url(e) {
		this.connection.url.set(e ? new URL(e) : void 0);
	}
	get name() {
		return this.#e.peek();
	}
	set name(e) {
		this.#e.set(n.Path.from(e));
	}
	get paused() {
		return this.controls.paused.peek();
	}
	set paused(e) {
		this.controls.paused.set(e);
	}
	get volume() {
		return this.controls.volume.peek();
	}
	set volume(e) {
		this.controls.volume.set(e);
	}
	get muted() {
		return this.controls.muted.peek();
	}
	set muted(e) {
		this.controls.muted.set(e);
	}
	get visible() {
		return this.controls.visible.peek();
	}
	set visible(e) {
		this.controls.visible.set(e);
	}
	get announced() {
		return this.#t.peek();
	}
	set announced(e) {
		this.#t.set(e);
	}
	set reload(e) {
		throw Error("moq-watch: `reload` was renamed to `announced`");
	}
	get delay() {
		return this.controls.delay.peek();
	}
	set delay(e) {
		this.controls.delay.set(e);
	}
	get buffer() {
		return this.controls.buffer.peek();
	}
	set buffer(e) {
		this.controls.buffer.set(e);
	}
	get latency() {
		return this.controls.delay.peek();
	}
	set latency(e) {
		throw Error("moq-watch: `latency` is gone; use `delay` and `buffer`");
	}
	get latencyMin() {
		return this.controls.delay.peek();
	}
	set latencyMin(e) {
		throw Error("moq-watch: `latencyMin` is gone; use `delay` and `buffer`");
	}
	set latencyMax(e) {
		throw Error("moq-watch: `latencyMax` is gone. Use `buffer`, the media held beyond the live edge; the old ceiling included the floor, so it is `latencyMax - delay`.");
	}
	get jitter() {
		return this.sync.out.jitter.peek();
	}
	set jitter(e) {
		throw Error("moq-watch: `jitter` is a readout; set `delay` instead");
	}
	reset() {
		this.player.reset();
	}
	get catalogFormat() {
		return this.#n.peek();
	}
	set catalogFormat(e) {
		this.#n.set(e);
	}
	get catalog() {
		return this.broadcast.out.catalog.peek();
	}
	set catalog(e) {
		this.#r.set(e);
	}
	get captions() {
		return this.controls.captions.peek();
	}
	set captions(e) {
		this.controls.captions.set(e || void 0);
	}
};
customElements.define("moq-watch", h);
//#endregion
export { h as default, f as parseCatalogFormat };

//# sourceMappingURL=element.js.map