import { isSupported as e } from "./index.js";
import { Effect as t, Signal as n } from "@moq/signals";
import * as r from "@moq/signals/dom";
//#region src/support/element.ts
var i = navigator.userAgent.toLowerCase().includes("firefox"), a = ["show", "details"], o = class extends HTMLElement {
	#e = new n("warning");
	#t = new n(!1);
	#n = new n(void 0);
	#r = new n(!1);
	#i;
	static observedAttributes = a;
	constructor() {
		super(), e().then((e) => this.#n.set(e)).catch((e) => console.error("Failed to detect watch support:", e));
	}
	connectedCallback() {
		this.#i = new t(), this.#i.run(this.#o.bind(this));
	}
	disconnectedCallback() {
		this.#i?.close(), this.#i = void 0;
	}
	attributeChangedCallback(e, t, n) {
		if (e === "show") {
			let e = n ?? "warning";
			if (e === "always" || e === "warning" || e === "error" || e === "never") this.show = e;
			else throw Error(`Invalid show: ${e}`);
		} else if (e === "details") this.details = n !== null;
		else throw Error(`Invalid attribute: ${e}`);
	}
	get show() {
		return this.#e.peek();
	}
	set show(e) {
		this.#e.set(e);
	}
	get details() {
		return this.#t.peek();
	}
	set details(e) {
		this.#t.set(e);
	}
	#a(e) {
		return e.webtransport === "none" || !e.audio.decoding || !e.video.decoding || !e.audio.render || !e.video.render || !Object.values(e.audio.decoding).some((e) => e === !0 || e === "full" || e === "partial") || !Object.values(e.video.decoding).some((e) => e.software || e.hardware) ? "none" : !Object.values(e.audio.decoding).every((e) => e === !0 || e === "full") || !Object.values(e.video.decoding).every((e) => e.software || e.hardware) ? "partial" : "full";
	}
	#o(e) {
		let t = e.get(this.#n);
		if (!t || e.get(this.#r)) return;
		let n = e.get(this.#e);
		if (n === "never") return;
		let i = this.#a(t);
		if (n === "warning" && i === "full" || n === "error" && i !== "none") return;
		let a = r.create("div", { style: {
			margin: "0 auto",
			maxWidth: "28rem",
			padding: "1rem"
		} });
		this.appendChild(a), e.cleanup(() => this.removeChild(a)), this.#s(a, i, e), e.get(this.#t) && this.#c(a, t, e);
	}
	#s(e, t, n) {
		let i = r.create("div", { style: {
			display: "flex",
			flexDirection: "row",
			gap: "1rem",
			flexWrap: "wrap",
			justifyContent: "space-between",
			alignItems: "center"
		} }), a = r.create("div", { style: { fontWeight: "bold" } });
		t === "full" ? a.textContent = "🟢 Full Browser Support" : t === "partial" ? a.textContent = "🟡 Partial Browser Support" : t === "none" && (a.textContent = "🔴 No Browser Support");
		let o = r.create("button", {
			type: "button",
			style: { fontSize: "14px" }
		});
		n.event(o, "click", () => {
			this.#t.update((e) => !e);
		}), n.run((e) => {
			o.textContent = e.get(this.#t) ? "Details ➖" : "Details ➕";
		});
		let s = r.create("button", {
			type: "button",
			style: { fontSize: "14px" }
		}, "Close ❌");
		n.event(s, "click", () => {
			this.#r.set(!0);
		}), i.appendChild(a), i.appendChild(o), i.appendChild(s), e.appendChild(i), n.cleanup(() => e.removeChild(i));
	}
	#c(e, t, n) {
		let a = r.create("div", { style: {
			display: "grid",
			gridTemplateColumns: "1fr 1fr 1fr",
			columnGap: "0.5rem",
			rowGap: "0.2rem",
			backgroundColor: "rgba(0, 0, 0, 0.6)",
			borderRadius: "0.5rem",
			padding: "1rem",
			fontSize: "0.875rem"
		} }), o = (e) => e ? "🟢 Yes" : "🔴 No", s = (e) => e?.hardware ? "🟢 Hardware" : e?.software ? `🟡 Software${i ? "*" : ""}` : "🔴 No", c = (e) => e === "full" ? "🟢 Full" : e === "partial" ? "🟡 Polyfill" : "🔴 None", l = (e, t, n) => {
			let i = r.create("div", { style: {
				gridColumnStart: "1",
				fontWeight: "bold",
				textAlign: "right"
			} }, e), o = r.create("div", { style: {
				gridColumnStart: "2",
				textAlign: "center"
			} }, t), s = r.create("div", { style: { gridColumnStart: "3" } }, n);
			a.appendChild(i), a.appendChild(o), a.appendChild(s);
		};
		if (l("WebTransport", "", c(t.webtransport)), l("Rendering", "Audio", o(t.audio.render)), l("", "Video", o(t.video.render)), l("Decoding", "Opus", c(t.audio.decoding.opus)), l("", "AAC", o(t.audio.decoding.aac)), l("", "AV1", s(t.video.decoding?.av1)), l("", "H.265", s(t.video.decoding?.h265)), l("", "H.264", s(t.video.decoding?.h264)), l("", "VP9", s(t.video.decoding?.vp9)), l("", "VP8", s(t.video.decoding?.vp8)), i) {
			let e = r.create("div", { style: {
				gridColumnStart: "1",
				gridColumnEnd: "4",
				textAlign: "center",
				fontSize: "0.875rem",
				fontStyle: "italic"
			} }, "Hardware acceleration is ", r.create("a", { href: "https://github.com/w3c/webcodecs/issues/896" }, "undetectable"), " on Firefox.");
			a.appendChild(e);
		}
		e.appendChild(a), n.cleanup(() => e.removeChild(a));
	}
};
customElements.define("moq-watch-support", o);
//#endregion
export { o as default };

//# sourceMappingURL=element.js.map