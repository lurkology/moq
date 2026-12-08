import { Announce as e, Error as t, Path as n, Time as r } from "@moq/net";
import { Effect as i, Signal as a, getter as o, readonlys as s } from "@moq/signals";
import * as c from "@moq/hang/catalog";
import { u53 as l } from "@moq/hang/catalog";
import * as u from "@moq/hang/container";
import * as d from "@moq/hang/util";
import * as f from "@moq/json";
import * as p from "@moq/msf";
import { CaptionsRenderer as m, VTTCue as h, parseText as g } from "media-captions";
//#region src/base64.ts
function _(e) {
	let t = atob(e), n = new Uint8Array(t.length);
	for (let e = 0; e < t.length; e++) n[e] = t.charCodeAt(e);
	return n;
}
//#endregion
//#region src/media.ts
function v(e, t) {
	if (e.get(t.broadcast.closed) !== void 0) return;
	let n = t.broadcast.track(t.track).subscribe({
		priority: t.priority,
		maxAge: t.maxAge.peek()
	});
	return e.cleanup(() => n.close()), e.run((e) => {
		n.update({
			priority: t.priority,
			maxAge: e.get(t.maxAge)
		});
	}), n;
}
async function y(e) {
	try {
		return await e.next();
	} catch (e) {
		if (e instanceof t.Session) throw e;
		e instanceof t.Stream ? console.debug("media subscription ended", e) : console.warn("media subscription failed", e);
		return;
	}
}
var b = 250, ee = 4e3, x = class {
	count = new a(0);
	#e = b;
	ok() {
		this.#e = b;
	}
	schedule(e, t) {
		if (e.abort.aborted) return;
		let n = this.#e;
		this.#e = Math.min(n * 2, ee), console.debug(`${t}: subscription over, subscribing again in ${n}ms`), e.timer(() => this.count.update((e) => e + 1), n);
	}
}, S = 20, C = 200, te = 4e3, ne = 1e3, re = .98, ie = .97, w = 50, T = 3e4, ae = 24e4, oe = 1e3, se = .85, ce = 5e3, le = 500, ue = 6e4, de = 6e4, fe = 1e4, pe = 80, me = class {
	#e = new Float64Array(C);
	#t = 0;
	#n;
	#r;
	#i = 300;
	#a = ce;
	#o = T;
	#s;
	#c;
	#l = Infinity;
	#u;
	#d = 0;
	#f = [];
	constructor() {
		this.#e[0] = 1;
	}
	get delay() {
		return this.#i;
	}
	takeLift() {
		let e = this.#d;
		return this.#d = 0, e;
	}
	rebase(e) {
		let t = Math.floor(e / S);
		for (let e = 0; e < C; e++) {
			let n = this.#e[e];
			this.#e[e] = 0, this.#e[Math.max(0, e - t)] += n;
		}
		this.#t = Math.max(0, this.#t - e), this.#l = Infinity, this.#u = void 0, this.#r = void 0, this.#i = Math.max(300, Math.ceil((this.#i - e) / w) * w);
	}
	stalled(e, t) {
		this.#f = this.#f.filter((e) => t - e < ue), this.#f.push(t), !(this.#f.length < 2 || e >= te) && (this.#p(t), this.#t = Math.max(this.#t, e));
	}
	short(e, t) {
		this.stalled(this.#i - 40 + e, t);
	}
	add(e, t) {
		return this.#l = Math.min(this.#l, e), this.#u === void 0 ? this.#u = t + fe : t >= this.#u && (this.#l >= pe && (this.#d = this.#l), this.#l = Infinity, this.#u = t + fe), e >= Math.max(le, this.#i) ? this.#i : (this.#p(t), this.#t = Math.max(this.#t, e), this.#i);
	}
	#p(e) {
		this.#n === void 0 ? this.#n = e + ne : e >= this.#n && (this.#m(e), this.#t = 0, this.#n = e + ne);
	}
	#m(e) {
		let t = this.#i > oe, n = t ? se : re;
		for (let e = 0; e < C; e++) this.#e[e] *= n;
		this.#e[Math.floor(Math.max(0, this.#t) / S)] += 1 - n;
		let r = 0;
		for (let e = this.#e[0]; e < ie && r < 199;) e += this.#e[++r];
		let i = (r + 2) * S, a = Math.min(te, Math.max(300, Math.ceil(i / w) * w));
		if (this.#s !== void 0 && e - this.#s >= de && (this.#s = void 0, t || (this.#a = ce)), this.#c !== void 0 && e - this.#c >= de && (this.#c = void 0, this.#o = T), a >= this.#i) {
			a > oe && !t && this.#s !== void 0 && (this.#a = Math.min(this.#a * 2, T)), a > this.#i && this.#c !== void 0 && (this.#o = Math.min(this.#o * 2, ae), this.#c = void 0), this.#i = a, this.#r = void 0;
			return;
		}
		this.#r ??= e, e - this.#r >= (t ? this.#a : this.#o) && (t && (this.#s = e), this.#c = e, this.#i = a, this.#r = void 0);
	}
}, he = r.Milli(20), ge = r.Milli(100), E = r.Milli(3e3), _e = 60, ve = 4e3, ye = .02, be = 1.25, xe = 30, Se = .002, Ce = .3, we = 1e3, Te = 1e4, D = Te * .25, O = D, Ee = Te, De = 1e3, Oe = 2e3, ke = 1e3, Ae = 250, je = 120, Me = 1e3, Ne = 100, Pe = 120, Fe = 400, Ie = class e {
	in;
	#e = {
		reference: new a(void 0),
		delay: new a(r.Milli.zero),
		jitter: new a(ge),
		timestamp: new a(void 0),
		buffered: new a(!1),
		maxAge: new a(r.Milli.zero),
		instant: new a(!1),
		presentation: new a(r.Milli.zero),
		rate: new a(1),
		debt: new a(r.Milli.zero),
		jumps: new a(0),
		backlog: new a(r.Milli.zero),
		patience: new a(r.Milli.zero)
	};
	out = s(this.#e);
	#t = 0;
	#n = 0;
	#r = 1;
	#i = 1;
	#a = new a(1);
	#o = 0;
	#s = 0;
	#c = 1;
	#l = -Infinity;
	#u;
	#d = -Infinity;
	#f = -Infinity;
	#p = /* @__PURE__ */ new Map();
	#m;
	#h = new a([]);
	#g = new a([]);
	#_ = new a([]);
	#v = [];
	#y;
	#b;
	#x = new a(r.Milli(300));
	#S = -Infinity;
	#C = r.Milli.zero;
	#w = 0;
	#T = new i();
	constructor(e) {
		this.in = {
			delay: o(e?.delay ?? "auto"),
			buffer: o(e?.buffer ?? r.Milli.zero),
			probe: o(e?.probe)
		}, this.#T.run((e) => this.#e.instant.set(e.get(this.in.delay) === "instant")), this.#T.run(this.#R.bind(this)), this.#T.run(this.#z.bind(this)), this.#T.run(this.#B.bind(this)), this.#T.run(this.#L.bind(this)), this.#T.run(this.#I.bind(this)), this.#T.run(this.#E.bind(this));
	}
	#E(e) {
		let t = e.get(this.#e.instant), n = e.get(this.#e.buffered), i = e.get(this.#e.maxAge), a = !t && !n;
		if (this.#e.backlog.set(a ? r.Milli.add(i, r.Milli(O)) : i), this.#e.patience.set(r.Milli(a ? Math.max(0, e.get(this.#e.delay) - Fe) : 0)), !a) {
			this.#O(0, r.Milli.now());
			return;
		}
		e.interval(() => {
			let e = r.Milli.now(), t = this.#D(e);
			if (t > O && this.#N(e, ke)) return;
			let n = this.#u;
			if (n && t > 0 && e - n.at > Ee) {
				if (t > n.debt / 2 && this.#N(e, ke)) return;
				this.#u = {
					at: e,
					debt: t
				};
			}
			this.#O(t, e);
		}, Ae);
	}
	#D(e) {
		let t = this.#t - (this.#i - 1) * (e - this.#n);
		return this.#t > 0 ? Math.max(0, t) : Math.min(0, t);
	}
	#O(e, t) {
		this.#o += this.#t - this.#D(t), this.#s += (this.#r - 1) * (t - this.#n), Math.abs(e) < 5 && (e = 0), e > 0 && (!this.#u || e > this.#D(t)) ? this.#u = {
			at: t,
			debt: e
		} : e <= 0 && this.#u !== void 0 && (this.#u = void 0, this.#d = t), this.#t = e, this.#n = t, this.#r = this.#k(e);
		let n = t - this.#l < we ? this.#c : 1;
		this.#i = 1 + (this.#r - 1) * n, this.#e.rate.set(this.#r), this.#a.set(this.#i), this.#e.debt.set(r.Milli(Math.round(e)));
	}
	#k(e) {
		if (e === 0 || e > 0 && this.#j()) return 1;
		let t = Math.abs(e), n = e > 0 ? .25 : .050000000000000044, r = t < xe ? Se : Math.min(Math.max(t / ve, ye), n);
		return 1 + Math.sign(e) * r;
	}
	pay(e) {
		let t = r.Milli.now(), n = this.#D(t);
		this.#o += this.#t - n, this.#s += (this.#r - 1) * (t - this.#n), this.#t = n, this.#n = t;
		let i = this.#o, a = this.#s;
		if (this.#o = 0, this.#s = 0, e !== void 0) {
			if (Math.abs(a) >= 2) {
				let n = Math.min(1.5, Math.max(0, e / a));
				this.#c = t - this.#l < we ? this.#c + Ce * (n - this.#c) : n, this.#l = t;
			}
			this.#O(n + i - e, t);
		}
	}
	#A(e) {
		return this.#r > 1.002 || e - this.#d < De;
	}
	#j() {
		for (let e of this.#v) {
			let t = e();
			if (t !== void 0 && t < Pe) return !0;
		}
		return !1;
	}
	#M() {
		let e = 0;
		for (let t of this.#g.peek()) e = Math.max(e, t.latency.peek() ?? 0);
		return Math.max(0, e - this.#e.presentation.peek());
	}
	#N(e, t = _e) {
		let n = this.#D(e), r = this.#e.reference.peek(), i = this.#e.timestamp.peek(), a = r === void 0 || i === void 0 ? 0 : Math.max(0, e - r - i);
		return n - a < t ? !1 : (this.#f = e, this.#u = void 0, this.#O(a, e), this.#e.jumps.update((e) => e + 1), !0);
	}
	#P(e, t, n = _e) {
		return !(e < n || t < this.#w || t - this.#f < Oe || typeof document < "u" && document.hidden || this.in.delay.peek() === "instant" || this.#e.buffered.peek());
	}
	owe(e) {
		let t = r.Milli.now(), n = this.#P(e, t, 0);
		if (!n && !this.#F(e)) return !1;
		let i = n && !this.#A(t);
		return i && this.#b?.short(e, t), this.#O(this.#D(t) + e, t), this.#t > O && this.#N(t), i && this.#b && this.#x.set(r.Milli(this.#b.delay)), !0;
	}
	missed(e) {
		let t = r.Milli.now();
		!this.#b || t < this.#w || typeof document < "u" && document.hidden || (this.#b.short(Math.max(e, this.#b.delay / 2), t), this.#x.set(r.Milli(this.#b.delay)));
	}
	lead(e) {
		let t = r.Milli.now(), n = this.#D(t);
		return n - e < -1e3 || !(this.#P(e, t, 0) && t - this.#S >= E) && !this.#F(e) ? !1 : (this.#O(n - e, t), !0);
	}
	#F(e) {
		return e > 120 || this.in.delay.peek() === "instant" || this.#e.buffered.peek() ? !1 : typeof document > "u" || !document.hidden;
	}
	register(e) {
		let t = { jitter: e };
		return this.#h.update((e) => [...e, t]), () => this.#h.update((e) => e.filter((e) => e !== t));
	}
	registerOutput(e) {
		let t = { latency: e };
		return this.#g.update((e) => [...e, t]), () => this.#g.update((e) => e.filter((e) => e !== t));
	}
	registerCushion(e) {
		return this.#v.push(e), () => {
			this.#v = this.#v.filter((t) => t !== e);
		};
	}
	registerPresentation(e) {
		let t = { latency: e };
		return this.#_.update((e) => [...e, t]), () => this.#_.update((e) => e.filter((e) => e !== t));
	}
	#I(e) {
		let t = r.Milli.zero;
		for (let n of e.get(this.#_)) t = r.Milli.max(t, e.get(n.latency) ?? r.Milli.zero);
		this.#e.presentation.set(t);
	}
	#L(e) {
		let t = e.get(this.#e.delay), n = e.get(this.in.delay) === "instant" ? r.Milli.zero : e.get(this.in.buffer);
		this.#e.buffered.set(n > 0), this.#e.maxAge.set(r.Milli.add(t, n));
	}
	#R(e) {
		if (e.get(this.in.delay) !== "adaptive") return;
		let t = new me();
		this.#b = t, this.#x.set(r.Milli(t.delay)), e.cleanup(() => {
			this.#b = void 0;
		});
	}
	#z(e) {
		let t = e.get(this.in.delay);
		if (t === "instant") {
			this.#m = void 0, this.#e.jitter.set(r.Milli.zero);
			return;
		}
		if (typeof t == "number") {
			this.#m = void 0, this.#e.jitter.set(t);
			return;
		}
		let n = e.get(this.in.probe)?.rtt;
		if (n !== void 0) {
			this.#m = this.#m === void 0 ? n : Math.min(this.#m, n);
			let e = r.Milli(Math.max(he, this.#m * 1.25));
			this.#e.jitter.set(e);
			return;
		}
		this.#m = void 0, this.#e.jitter.set(ge);
	}
	#B(e) {
		let t = e.get(this.in.delay);
		if (typeof t == "number") {
			this.#e.delay.set(t), this.#C = r.Milli.zero;
			return;
		}
		let n = e.get(this.#e.jitter), i = r.Milli.zero;
		for (let t of e.get(this.#h)) i = r.Milli.max(i, e.get(t.jitter) ?? r.Milli.zero);
		let a = r.Milli.zero;
		for (let t of e.get(this.#g)) a = r.Milli.max(a, e.get(t.latency) ?? r.Milli.zero);
		let o = t === "instant", s = o ? r.Milli.zero : r.Milli.add(i, n);
		t === "adaptive" && (s = r.Milli.max(s, e.get(this.#x))), o || (s = r.Milli.add(s, a));
		let c = this.#e.delay.peek();
		this.#e.delay.set(s);
		let l = s - c - (a - this.#C);
		this.#C = o ? r.Milli.zero : a, l > 0 && this.#V(l);
	}
	#V(e) {
		let t = r.Milli.now();
		if (this.#e.reference.peek() === void 0 || this.#e.instant.peek() || this.#e.buffered.peek() || t < this.#w || t - this.#S < E) return;
		let n = this.#D(t);
		this.#O(Math.max(Math.min(n, -1e3), n - e), t);
	}
	received(e, t = "") {
		this.#U(e, t), this.#H(e);
	}
	settle() {
		this.#w = r.Milli.now() + E;
	}
	#H(e) {
		let t = this.#b;
		if (!t) return;
		let n = this.#e.reference.peek(), i = r.Milli.now();
		if (n === void 0 || i < this.#w || typeof document < "u" && document.hidden || this.#A(i)) return;
		t.add(r.Milli.sub(r.Milli.sub(i, e), n), i);
		let a = t.takeLift();
		a && (this.#e.reference.set(r.Milli.add(n, r.Milli(a))), t.rebase(a)), this.#x.set(r.Milli(t.delay));
	}
	#U(t, n) {
		this.#e.timestamp.update((e) => e === void 0 || t > e ? t : e);
		let i = r.Milli.now(), a = r.Milli.sub(i, t), o = this.#e.reference.peek();
		if (o === void 0) {
			this.#S = i, this.#e.reference.set(a);
			return;
		}
		let s = this.#e.delay.peek(), c = this.#D(i), l = r.Milli.add(r.Milli.sub(o, a), r.Milli(s + c)), u = n === "audio" ? this.#M() : 0, d = n !== "video" || this.#y?.() === void 0;
		if (l < u && d && this.#P(u - l, i) && (this.#b?.stalled(r.Milli.sub(a, o), i), this.#O(c + u - l, i), l = r.Milli(u), this.#t > O && this.#N(i), this.#b && this.#x.set(r.Milli(this.#b.delay))), l < 0) {
			let e = this.#p.get(n);
			e ? (e.count++, e.maxMs = Math.max(e.maxMs, -l)) : this.#p.set(n, {
				count: 1,
				maxMs: -l
			});
		} else {
			let t = this.#p.get(n);
			if (t) {
				let r = n ? `sync[${n}]` : "sync", i = e.#G(t.maxMs);
				console.debug(`${r}: ${t.count} late frame(s), max ${i} behind`), this.#p.delete(n);
			}
		}
		if (a >= o) return;
		let f = this.#e.maxAge.peek();
		r.Milli.add(r.Milli.sub(o, a), s) <= f || this.#e.reference.set(r.Milli.add(a, r.Milli.sub(f, s)));
	}
	reset() {
		this.#e.reference.set(void 0), this.#p.clear(), this.#O(0, r.Milli.now());
	}
	now() {
		let e = this.goal();
		if (e === void 0) return;
		let t = this.#y?.();
		return t === void 0 || Math.abs(t - e) > Me ? e : t;
	}
	goal() {
		let e = this.#e.reference.peek();
		if (e === void 0) return;
		let t = r.Milli.now();
		return r.Milli(t - e - this.#e.delay.peek() - this.#D(t));
	}
	goalIn(e) {
		let t = this.goal();
		return t === void 0 ? void 0 : r.Milli(t + e * this.#i);
	}
	get clockRate() {
		return this.#i;
	}
	registerMaster(e) {
		return this.#y = e, () => {
			this.#y === e && (this.#y = void 0);
		};
	}
	async wait(e) {
		if (this.in.delay.peek() !== "instant") {
			if (this.#e.reference.peek() === void 0) throw Error("reference not set; call received() first");
			for (;;) {
				if (this.in.delay.peek() === "instant") return;
				let t = this.now();
				if (t === void 0) return;
				let n = r.Milli.sub(e, t) / this.#i;
				if (n <= 0 || n < 5 || await this.#W(Math.min(n, Ne)) && n <= Ne) return;
			}
		}
	}
	#W(e) {
		return new Promise((t) => {
			let n = (e) => {
				clearTimeout(r);
				for (let e of i) e();
				t(e);
			}, r = setTimeout(() => n(!0), e), i = [
				this.in.delay.changed(() => n(!1)),
				this.#e.delay.changed(() => n(!1)),
				this.#e.reference.changed(() => n(!1)),
				this.#e.rate.changed(() => n(!1)),
				this.#a.changed(() => n(!1))
			];
		});
	}
	static #G(e) {
		if (e = Math.round(e), e < 1e3) return `${e}ms`;
		let t = e / 1e3;
		if (t < 60) return `${Math.round(t * 10) / 10}s`;
		let n = t / 60;
		return `${Math.round(n * 10) / 10}m`;
	}
	close() {
		this.#T.close();
	}
}, k = 1024;
function Le() {
	return {
		times: new SharedArrayBuffer(k * Float64Array.BYTES_PER_ELEMENT),
		reads: new SharedArrayBuffer(k * 2 * Int32Array.BYTES_PER_ELEMENT),
		count: new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT)
	};
}
var Re = class {
	#e;
	#t;
	#n;
	constructor(e) {
		this.#e = new Float64Array(e.times), this.#t = new Int32Array(e.reads), this.#n = new Int32Array(e.count);
	}
	at(e) {
		let t = Atomics.load(this.#n, 0);
		for (let n = 1; n < Math.min(t, 1023); n++) {
			let r = (t - n) % k, i = this.#e[r];
			if (i > e) continue;
			let a = this.#t[r * 2], o = this.#t[r * 2 + 1];
			if (n === 1) return {
				read: a,
				timeline: o
			};
			let s = (r + 1) % k;
			if (this.#t[s * 2 + 1] !== o) return {
				read: a,
				timeline: o
			};
			let c = this.#e[s] - i, l = c > 0 ? Math.min(1, (e - i) / c) : 0;
			return {
				read: a + (this.#t[s * 2] - a | 0) * l,
				timeline: o
			};
		}
	}
}, ze = class {
	#e = [];
	#t = [];
	add(e) {
		for (let t = 0; t + 1 < e.length; t += 2) this.#e.push(e[t]), this.#t.push(e[t + 1]);
		let t = this.#e.length - k;
		t > 0 && (this.#e.splice(0, t), this.#t.splice(0, t));
	}
	clear() {
		this.#e = [], this.#t = [];
	}
	at(e) {
		for (let t = this.#e.length - 1; t >= 0; t--) {
			if (this.#e[t] > e) continue;
			if (t === this.#e.length - 1) return this.#t[t];
			let n = this.#e[t + 1] - this.#e[t], r = n > 0 ? Math.min(1, (e - this.#e[t]) / n) : 0;
			return this.#t[t] + (this.#t[t + 1] - this.#t[t]) * r;
		}
	}
}, Be = 128;
function Ve(e) {
	return Math.ceil(e / 4);
}
function He(e, t) {
	return Math.max(Be, Math.ceil(e * r.Second.fromMilli(t)));
}
//#endregion
//#region src/audio/slew.ts
var Ue = .003, We = .25, Ge = .006, Ke = .001, qe = class {
	#e;
	#t;
	#n = 1;
	constructor(e) {
		this.#e = e;
	}
	update(e) {
		this.#t = this.#t === void 0 ? e : this.#t + We * (e - this.#t);
		let t = this.#t / this.#e;
		return Math.abs(t) > Ge ? this.#n = 1 + Math.sign(t) * Ue : (Math.abs(t) < Ke || Math.sign(t) !== Math.sign(this.#n - 1)) && (this.#n = 1), this.#n;
	}
	reset() {
		this.#t = void 0, this.#n = 1;
	}
}, Je = .002;
function Ye(e) {
	return Math.max(1, Math.round(Je * e));
}
function Xe(e, t, n, r) {
	let i = e[0].length;
	if (t <= 0) return !0;
	let a = Ye(n);
	for (let n of e) {
		if (r) for (let e = 0; e < Math.min(a, t); e++) n[e] *= (e + 1) / (a + 1);
		if (t < i) {
			let e = Math.max(0, t - a);
			for (let r = e; r < t; r++) n[r] *= (t - r) / (t - e + 1);
		}
	}
	return t < i;
}
var Ze = class {
	#e;
	#t;
	#n = 0;
	#r = 0;
	#i = 0;
	constructor(e, t) {
		this.#e = Ye(t), this.#t = Array.from({ length: e }, () => new Float32Array(this.#e));
	}
	keep(e) {
		let t = e(this.#t, this.#e), n = (this.#e - this.#i) / this.#e;
		for (let e of this.#t) {
			for (let r = 0; r < t; r++) e[r] *= n * (1 - (r + 1) / (t + 1));
			e.fill(0, t);
		}
		this.#n = this.#e, this.#i = 0;
	}
	tail(e, t) {
		let n = Math.min(this.#n, e[0].length);
		this.#n = 0;
		for (let r = 0; r < e.length && n > 0; r++) {
			let i = e[r], a = this.#t[r];
			for (let e = 0; e < n; e++) i[e] = (e < t ? i[e] * (e + 1) / (n + 1) : 0) + a[e];
		}
	}
	get ramp() {
		return this.#e;
	}
	close(e) {
		let t = e[0].length, n = Math.max(0, t - this.#e);
		for (let r of e) for (let e = n; e < t; e++) r[e] *= (t - e) / (t - n + 1);
		this.#i = this.#e;
	}
	onset(e, t, n) {
		n && (this.#r = 0, this.#i = this.#e);
		for (let n = 0; n < t; n++) {
			let t = !0;
			for (let r of e) t &&= r[n] === 0;
			if (t) {
				this.#r++;
				continue;
			}
			if (this.#r >= this.#e && (this.#i = this.#e), this.#r = 0, this.#i === 0) continue;
			let r = (this.#e - this.#i + 1) / (this.#e + 1);
			for (let t of e) t[n] *= r;
			this.#i--;
		}
		t < e[0].length && (this.#r = 0);
	}
};
function A(e) {
	return Math.round((e - 1) * 1e6);
}
function Qe(e, t, n) {
	if (t === 1) {
		let t = Math.round(e + n);
		return {
			step: (t - e) / n,
			consumed: t,
			phase: 0
		};
	}
	let r = e + n * t, i = Math.floor(r);
	return {
		step: t,
		consumed: i,
		phase: r - i
	};
}
function $e(e, t, n, r, i, a) {
	for (let o = 0; o < a.length; o++) {
		let s = r + o * i, c = Math.floor(s), l = s - c, u = n + c, d = e[t(u - 1)], f = e[t(u)], p = e[t(u + 1)], m = e[t(u + 2)];
		a[o] = f + .5 * l * (p - d + l * (2 * d - 5 * f + 4 * p - m + l * (3 * (f - p) + m - d)));
	}
}
//#endregion
//#region src/audio/stretch.ts
var et = .01, tt = .02, nt = .0025, rt = .02, it = .005, j = 4, at = .9, ot = 50, st = .02, ct = 1e-6, lt = 4, ut = .5, dt = 2, ft = .02, pt = .002, mt = class {
	channels;
	#e;
	#t;
	#n;
	#r;
	#i;
	#a;
	#o;
	#s;
	#c = 0;
	#l;
	#u;
	#d = 0;
	#f;
	#p = 0;
	#m = 0;
	#h = 0;
	#g = !1;
	#_ = !1;
	#v = !1;
	#y = [];
	#b = 0;
	constructor(e, t) {
		this.channels = e, this.#e = 2 * Math.round(tt * t / 2), this.#t = this.#e / 2, this.#n = Math.round(it * t), this.#r = Math.round(nt * t), this.#i = Math.round(rt * t), this.#a = new Float32Array(this.#e);
		for (let e = 0; e < this.#e; e++) this.#a[e] = .5 - .5 * Math.cos(2 * Math.PI * e / this.#e);
		this.#s = Array.from({ length: e }, () => new Float32Array(this.#e * 2)), this.#l = Array.from({ length: e }, () => new Float32Array(this.#t)), this.#u = new Float32Array(Math.ceil(this.#t / j)), this.#o = new Float32Array(Math.ceil(this.#i / (j / 2)) + 2 * this.#u.length + 2);
	}
	get engaged() {
		return this.#g;
	}
	get lookahead() {
		return this.#e + this.#i;
	}
	get next() {
		return this.#y.length ? this.#y[0] + this.#b : this.#p;
	}
	peek(e, t) {
		let n = Math.min(t, this.#c), r = Math.min(t - n, this.#t);
		for (let t = 0; t < this.channels; t++) e[t].set(this.#s[t].subarray(0, n)), e[t].set(this.#l[t].subarray(0, r), n);
		return n + r;
	}
	reset() {
		this.#g = !1, this.#_ = !1, this.#v = !1, this.#c = 0, this.#p = 0, this.#m = 0, this.#h = 0, this.#y = [], this.#b = 0;
	}
	process(e, t, n, r) {
		let i = e[0].length, a = Math.abs(t - 1) <= et;
		if (!this.#g) {
			if (a || this.lookahead > r) return;
			this.#C(n);
		}
		for (; this.#c < i && !this.#_;) {
			let e = this.#p;
			if (!a && e + this.lookahead <= r) {
				let r = this.#d / (this.#u.length * this.channels * this.channels), i = this.#w(r), a = this.#i - this.#n;
				this.#m += this.#t * (this.#T(t, i) - 1), this.#m = Math.min(a, Math.max(-a, this.#m));
				let o = this.#E(n, e, Math.sign(t - 1), i, r < ct);
				this.#m -= o, this.#D(n, e + o), this.#p = e + o + this.#t;
				continue;
			}
			if (e + this.#e <= r) this.#D(n, e);
			else {
				let t = e + this.#t <= r;
				this.#S(n, e, t), this.#v = !t;
			}
			this.#p = e + this.#t, this.#_ = !0;
		}
		let o = Math.min(i, this.#c);
		for (let t = 0; t < this.channels; t++) {
			let n = this.#s[t];
			e[t].set(n.subarray(0, o)), n.copyWithin(0, o, this.#c);
		}
		this.#c -= o, this.#x(o);
		let s = this.#p;
		if (o < i) {
			let t = this.#v ? 0 : Math.max(0, Math.min(i - o, r - s));
			for (let r = 0; r < this.channels; r++) for (let i = 0; i < t; i++) e[r][o + i] = n(r, s + i);
			return this.#v && (s -= this.#t), s += t, this.reset(), {
				consumed: s,
				filled: o + t
			};
		}
		this.#p -= s;
		for (let e = 0; e < this.#y.length; e++) this.#y[e] -= s;
		return {
			consumed: s,
			filled: i
		};
	}
	#x(e) {
		for (; e > 0 && this.#y.length;) {
			let t = Math.min(e, this.#t - this.#b);
			this.#b += t, e -= t, this.#b === this.#t && (this.#y.shift(), this.#b = 0);
		}
	}
	#S(e, t, n) {
		let r = this.#t;
		for (let i = 0; i < this.channels; i++) {
			let a = this.#s[i], o = this.#l[i];
			for (let s = 0; s < r; s++) a[this.#c + s] = o[s] + (n ? e(i, t + s) * this.#a[s] : 0);
			o.fill(0);
		}
		this.#c += r, this.#y.push(t);
	}
	#C(e) {
		this.#g = !0, this.#_ = !1, this.#v = !1, this.#c = 0, this.#p = 0, this.#m = 0, this.#h = 0, this.#y = [], this.#b = 0;
		for (let t = 0; t < this.channels; t++) {
			let n = this.#l[t];
			for (let r = 0; r < this.#t; r++) n[r] = e(t, r) * this.#a[this.#t + r];
		}
		this.#O(e, 0);
	}
	#w(e) {
		let t = this.#f ?? e, n = e < ct || e < st * t;
		return this.#f = t + (n ? pt : ft) * (e - t), n;
	}
	#T(e, t) {
		return t ? Math.min(dt, Math.max(ut, 1 + (e - 1) * lt)) : e;
	}
	#E(e, t, n, r, i) {
		let a = Math.round(this.#m) * n;
		if (n === 0 || a < this.#r) return 0;
		let o = Math.min(a + this.#n, n > 0 ? this.#i : this.#t);
		if (i) return n * Math.min(a, o);
		let s = j / 2, c = Math.floor((o - this.#r) / s) + 1, l = this.#u.length, u = n > 0 ? t + this.#r : t - (this.#r + (c - 1) * s), d = this.#o, f = c + 2 * (l - 1);
		for (let t = 0; t < f; t++) d[t] = this.#k(e, u + t * s);
		let p = 0, m = -Infinity;
		for (let e = 0; e < c; e++) {
			let t = 0, n = 1e-9;
			for (let r = 0; r < l; r++) {
				let i = d[e + 2 * r];
				t += i * this.#u[r], n += i * i;
			}
			let r = t / Math.sqrt(n);
			r > m && (m = r, p = e);
		}
		m /= Math.sqrt(this.#d + 1e-9);
		let h = this.#i - this.#n - this.#r, g = 1 - Math.min(1, this.#h / ot), _ = (at - .4 * Math.min(1, (a - this.#r) / h)) * g;
		return !r && m < _ ? (a >= this.#r + h && this.#h++, 0) : (this.#h = 0, n > 0 ? this.#r + p * s : -(this.#r + (c - 1 - p) * s));
	}
	#D(e, t) {
		let n = this.#t;
		for (let r = 0; r < this.channels; r++) {
			let i = this.#s[r], a = this.#l[r];
			for (let o = 0; o < n; o++) i[this.#c + o] = a[o] + e(r, t + o) * this.#a[o], a[o] = e(r, t + n + o) * this.#a[n + o];
		}
		this.#c += n, this.#y.push(t), this.#O(e, t + n);
	}
	#O(e, t) {
		let n = 0;
		for (let r = 0; r < this.#u.length; r++) {
			let i = this.#k(e, t + r * j);
			this.#u[r] = i, n += i * i;
		}
		this.#d = n;
	}
	#k(e, t) {
		let n = 0;
		for (let r = 0; r < this.channels; r++) n += e(r, t);
		return n;
	}
}, M = 0, N = 1, P = 2, F = 3, I = 4, L = 5, R = 6, z = 7, ht = 8, gt = 4294967295n;
function B(e, t) {
	return BigInt(e >>> 0) << 32n | BigInt(t >>> 0);
}
function V(e) {
	return Number(e >> 32n) | 0;
}
function _t(e) {
	return !!(V(e) & 1);
}
function H(e) {
	return Number(e & gt) | 0;
}
function vt(e) {
	return e <= 1 ? 1 : 1 << 32 - Math.clz32(e - 1);
}
function yt(e, t, n, r = !1) {
	if (e <= 0) throw Error("invalid channels");
	if (t <= 0 || t > 2 ** 30) throw Error("invalid capacity");
	if (n <= 0) throw Error("invalid sample rate");
	t = vt(t);
	let i = new SharedArrayBuffer(e * t * Float32Array.BYTES_PER_ELEMENT), a = new SharedArrayBuffer(ht * Int32Array.BYTES_PER_ELEMENT), o = new SharedArrayBuffer(BigInt64Array.BYTES_PER_ELEMENT), s = new Int32Array(a);
	return Atomics.store(s, P, 1), {
		channels: e,
		capacity: t,
		rate: n,
		samples: i,
		control: a,
		state: o,
		buffered: r
	};
}
function bt(e, t) {
	return (e - t | 0) > 0 ? e : t;
}
function U(e, t) {
	return e & t - 1;
}
var xt = class e {
	channels;
	capacity;
	rate;
	buffered;
	init;
	#e;
	#t;
	#n;
	#r = !1;
	#i = 0;
	#a = 0;
	#o = 0;
	#s;
	#c;
	#l;
	#u = !0;
	#d = !1;
	#f;
	#p;
	#m = !1;
	#h = 0;
	#g = 0;
	#_ = (e) => U(e, this.capacity);
	constructor(e, t) {
		this.channels = e.channels, this.capacity = e.capacity, this.rate = e.rate, this.buffered = e.buffered, this.init = e, this.#s = new qe(e.rate), this.#p = new Ze(e.channels, e.rate), this.#e = new Int32Array(e.control), this.#t = new BigInt64Array(e.state), this.#n = [];
		for (let t = 0; t < this.channels; t++) this.#n.push(new Float32Array(e.samples, t * this.capacity * Float32Array.BYTES_PER_ELEMENT, this.capacity));
		t !== void 0 && this.#v(t);
	}
	#v(e) {
		if (e.channels !== this.channels || e.rate !== this.rate) return;
		let t = Atomics.load(e.#e, F), n = Atomics.load(e.#t, 0);
		for (;;) {
			let e = Atomics.load(this.#t, 0);
			if (Atomics.load(this.#e, F) !== t || (H(n) - H(e) | 0) <= 0) return;
			let r = B(V(e), H(n));
			if (Atomics.compareExchange(this.#t, 0, e, r) === e) return;
		}
	}
	#y(e) {
		for (;;) {
			let t = Atomics.load(this.#t, 0);
			if ((e - H(t) | 0) <= 0) return;
			let n = B(V(t), e);
			if (Atomics.compareExchange(this.#t, 0, t, n) === t) return;
		}
	}
	#b(e) {
		for (;;) {
			let t = Atomics.load(this.#t, 0), n = B(V(t) + e | 0, H(t));
			if (Atomics.compareExchange(this.#t, 0, t, n) === t) return;
		}
	}
	insert(e, t) {
		if (t.length !== this.channels) throw Error("wrong number of channels");
		let n = Math.round(r.Second.fromMicro(e) * this.rate), i = t[0].length, a = 0;
		if (!this.#r) {
			this.#i = n;
			let e = V(Atomics.load(this.#t, 0));
			Atomics.add(this.#e, F, 1), Atomics.store(this.#t, 0, B(e + 2 | 0, 0)), Atomics.store(this.#e, M, 0), this.#r = !0, this.#a = 0, this.#o = 0;
		}
		n = n - this.#i | 0;
		let o = n + i | 0, s = H(Atomics.load(this.#t, 0)), c = s - n | 0;
		if (c > 0) {
			if (c >= i) return;
			a = c, n = n + c | 0;
		}
		let l = i - a;
		(o - s | 0) > this.capacity && this.#y(o - this.capacity | 0);
		let u = Atomics.load(this.#e, M), d = n - u | 0, f = Ye(this.rate), p = d >= f && a === 0 ? Math.min(f, l) : 0;
		if (d > 0) {
			let e = Math.min(d, this.capacity), t = p > 0 && (u - f - s | 0) > this.rate * .1 ? f : 0;
			for (let n = 0; n < this.channels; n++) {
				let r = this.#n[n];
				for (let e = 0; e < t; e++) r[U(u - 1 - e | 0, this.capacity)] *= (e + 1) / (f + 1);
				for (let t = 0; t < e; t++) r[U(u + t | 0, this.capacity)] = 0;
			}
		}
		for (let e = 0; e < this.channels; e++) {
			let r = t[e], i = this.#n[e];
			for (let e = 0; e < p; e++) i[U(n + e | 0, this.capacity)] = r[e] * (e + 1) / (f + 1);
			for (let e = p; e < l; e++) i[U(n + e | 0, this.capacity)] = r[a + e];
		}
		Atomics.store(this.#e, M, bt(Atomics.load(this.#e, M), o)), this.#x();
	}
	#x() {
		let e = H(Atomics.load(this.#t, 0)), t = Atomics.load(this.#e, M), n = Atomics.load(this.#e, N);
		(t - e | 0) >= n && n > 0 && Atomics.store(this.#e, P, 0);
	}
	#S(e, t, n) {
		let r = 1 + Atomics.load(this.#e, R) / 1e6, i = this.#g + e - t * n / r, a = Math.round(i);
		this.#g = i - a, a !== 0 && Atomics.add(this.#e, z, a);
	}
	get gained() {
		return Atomics.load(this.#e, z);
	}
	read(e) {
		this.#d = !1;
		let t = this.#u, n = this.#T(e);
		return this.#p.tail(e, n), this.#u = this.#d || Xe(e, n, this.rate, !1), this.#p.onset(e, n, t && n > 0), this.#m = n === e[0].length && !this.#d && this.#C(), this.#m && this.#p.close(e), n;
	}
	#C() {
		let e = this.#f;
		if (e === void 0 || this.#c?.engaged && this.#l === e) return !1;
		let t = this.#p.ramp;
		if ((Atomics.load(this.#e, M) - e | 0) < t) return !0;
		for (let n = 0; n < t; n++) for (let t of this.#n) if (t[this.#_(e + n | 0)] !== 0) return !1;
		return !0;
	}
	#w() {
		let e = this.#f;
		if (e === void 0 || this.#u || this.#m) return;
		let t = this.#c;
		this.#p.keep((n, r) => {
			if (t?.engaged && this.#l === e) return t.peek(n, r);
			let i = Atomics.load(this.#e, M) - e | 0, a = i > 0 && i < r ? i : r;
			for (let t = 0; t < this.channels; t++) for (let r = 0; r < a; r++) n[t][r] = this.#n[t][this.#_(e + r | 0)];
			return a;
		});
	}
	#T(e) {
		let t = Atomics.load(this.#t, 0);
		if (Atomics.load(this.#e, P) === 1 || _t(t)) return this.#h = 0, this.#w(), 0;
		let n = Atomics.load(this.#e, I);
		if (n > 0) {
			this.#h = 0, this.#w(), Atomics.compareExchange(this.#e, I, n, Math.max(0, n - e[0].length));
			for (let t of e) t.fill(0);
			return this.#d = !0, e[0].length;
		}
		let r = H(t), i = Atomics.load(this.#e, M), a = Atomics.load(this.#e, N), o = i - r | 0;
		if (!this.buffered && a > 0 && o > a + Ve(this.rate)) {
			let e = i - a | 0;
			(e - r | 0) > 0 && (r = e, this.#h = 0);
		}
		let s = i - r | 0, c = e[0].length, l = 1 + Atomics.load(this.#e, L) / 1e6;
		this.#f !== void 0 && r !== this.#f && this.#w(), this.#c ??= new mt(this.channels, this.rate);
		let u = this.#c;
		if (this.#l !== r && u.reset(), u.engaged || Math.abs(l - 1) > .01) {
			let n = this.#n, i = this.#_, a = u.process(e, l, (e, t) => n[e][i(r + t | 0)], s);
			if (a !== void 0) {
				this.#h = 0;
				let n = B(V(t), r + a.consumed | 0);
				if (Atomics.compareExchange(this.#t, 0, t, n) !== t) {
					for (let t of e) t.fill(0);
					return u.reset(), 0;
				}
				return this.#l = r + a.consumed | 0, this.#f = this.#l, this.#S(a.consumed, a.filled, l), a.filled;
			}
		}
		let d = Math.abs(l - 1) > .01 ? 1 : l;
		if (d !== 1 || this.#h !== 0) {
			let n = Qe(this.#h, d, c);
			if (s >= n.consumed + 3) {
				for (let t = 0; t < this.channels; t++) $e(this.#n[t], this.#_, r, this.#h, n.step, e[t]);
				let i = B(V(t), r + n.consumed | 0);
				if (Atomics.compareExchange(this.#t, 0, t, i) !== t) {
					for (let t of e) t.fill(0);
					return this.#h = 0, 0;
				}
				return this.#h = n.phase, this.#f = r + n.consumed | 0, d === l && this.#S(n.consumed, c, l), c;
			}
			this.#h = 0;
		}
		let f = Math.min(s, e[0].length);
		if (f <= 0) return (r - H(t) | 0) > 0 && Atomics.compareExchange(this.#t, 0, t, B(V(t), r)), 0;
		for (let t = 0; t < this.channels; t++) {
			let n = this.#n[t], i = e[t];
			for (let e = 0; e < f; e++) i[e] = n[U(r + e | 0, this.capacity)];
		}
		let p = B(V(t), r + f | 0);
		if (Atomics.compareExchange(this.#t, 0, t, p) !== t) {
			for (let t = 0; t < this.channels; t++) e[t].fill(0, 0, f);
			return 0;
		}
		return this.#f = r + f | 0, f;
	}
	setLatency(e) {
		let t = Atomics.exchange(this.#e, N, e);
		this.buffered && t > 0 && e > t && (Atomics.store(this.#e, P, 1), this.#b(2)), this.#x();
	}
	align(e, t, n = 1) {
		if (!this.#r || this.stalled) return;
		let i = Math.round(r.Second.fromMicro(e) * this.rate) - this.#i | 0, a = i - (H(Atomics.load(this.#t, 0)) - Atomics.load(this.#e, I)) | 0;
		if (Math.abs(a) <= r.Second.fromMicro(t) * this.rate) {
			Atomics.store(this.#e, R, A(n)), Atomics.store(this.#e, L, A(n * this.#s.update(a)));
			return;
		}
		if (this.#s.reset(), Atomics.store(this.#e, L, A(n)), Atomics.store(this.#e, R, A(n)), a > 0) {
			Atomics.store(this.#e, I, 0);
			let e = Atomics.load(this.#e, M);
			this.#y((i - e | 0) > 0 ? e : i);
			return;
		}
		let o = Atomics.load(this.#e, N) + Ve(this.rate) - this.length;
		Atomics.store(this.#e, I, Math.max(0, Math.min(-a, o)));
	}
	truncate(e) {
		let t = Math.round(r.Second.fromMicro(e) * this.rate) - this.#i | 0;
		if (!((Atomics.load(this.#e, M) - t | 0) <= 0)) {
			for (this.#b(1);;) {
				let e = Atomics.load(this.#e, M), n = bt(t, H(Atomics.load(this.#t, 0)));
				if ((e - n | 0) <= 0 || Atomics.compareExchange(this.#e, M, e, n) === e) break;
			}
			this.#b(1);
		}
	}
	reset() {
		this.#r = !1, Atomics.store(this.#e, P, 1), Atomics.store(this.#e, I, 0), Atomics.store(this.#e, L, 0), Atomics.store(this.#e, R, 0), this.#s.reset();
		let e = Atomics.load(this.#e, M), t = Atomics.load(this.#t, 0);
		Atomics.store(this.#t, 0, B(V(t), e));
	}
	resize(t) {
		let n = yt(this.channels, t, this.rate, this.buffered), r = new e(n);
		r.#r = this.#r, r.#i = this.#i, r.#s = this.#s;
		let i = Atomics.load(this.#t, 0), a = H(i), o = Atomics.load(this.#e, M), s = Atomics.load(this.#e, N), c = Atomics.load(this.#e, P), l = o - a | 0, u = Math.max(0, Math.min(l, r.capacity)), d = o - u | 0, f = +(u < r.capacity && u < this.capacity);
		for (let e = 0; e < this.channels; e++) {
			let t = this.#n[e], n = r.#n[e];
			for (let e = -f; e < u; e++) {
				let i = d + e | 0;
				n[U(i, r.capacity)] = t[U(i, this.capacity)];
			}
		}
		return Atomics.store(r.#e, F, Atomics.load(this.#e, F)), Atomics.store(r.#t, 0, B(V(i), d)), Atomics.store(r.#e, M, o), Atomics.store(r.#e, N, s), Atomics.store(r.#e, P, c), Atomics.store(r.#e, I, Atomics.load(this.#e, I)), Atomics.store(r.#e, L, Atomics.load(this.#e, L)), Atomics.store(r.#e, R, Atomics.load(this.#e, R)), Atomics.store(r.#e, z, Atomics.load(this.#e, z)), r.#a = this.#E(a) + (d - a | 0), r.#o = d, r;
	}
	#E(e) {
		return this.#a += e - this.#o | 0, this.#o = e, this.#a;
	}
	#D() {
		return this.#E(H(Atomics.load(this.#t, 0)));
	}
	get timestamp() {
		return r.Micro.fromSecond((this.#i + this.#D()) / this.rate);
	}
	get cursor() {
		let e = H(Atomics.load(this.#t, 0));
		return {
			read: e + (this.#c?.engaged && this.#l === e ? Math.round(this.#c.next) : 0) | 0,
			timeline: Atomics.load(this.#e, F)
		};
	}
	get timeline() {
		return Atomics.load(this.#e, F);
	}
	timestampOf(e) {
		let t = Math.floor(e), n = (t - H(Atomics.load(this.#t, 0)) | 0) + (e - t);
		return r.Micro.fromSecond((this.#i + this.#D() + n) / this.rate);
	}
	get anchored() {
		return this.#r;
	}
	get stalled() {
		return Atomics.load(this.#e, P) === 1;
	}
	get length() {
		return Atomics.load(this.#e, M) - H(Atomics.load(this.#t, 0)) | 0;
	}
}, St = class {
	#e;
	#t;
	#n = [];
	#r;
	#i = !0;
	#a;
	#o;
	constructor(e, t) {
		this.#e = e, this.#t = t;
	}
	setHeadroom(e) {
		this.#t = e;
	}
	wait(e, t) {
		return !this.#e || t.aborted || this.#c(e) ? Promise.resolve() : new Promise((n) => {
			let r = () => {
				this.#n = this.#n.filter((e) => e !== i), n();
			}, i = {
				timestamp: e,
				resolve: () => {
					t.removeEventListener("abort", r), n();
				}
			};
			t.addEventListener("abort", r, { once: !0 }), this.#n.push(i);
		});
	}
	observe(e, t) {
		this.#r = e, this.#i = t, t || (this.#a = void 0, this.#o = void 0), this.#s();
	}
	reset() {
		this.#r = void 0, this.#i = !0, this.#a = void 0, this.#o = void 0, this.#s();
	}
	close() {
		this.#e = !1;
		for (let { resolve: e } of this.#n) e();
		this.#n = [];
	}
	#s() {
		this.#n = this.#n.filter(({ timestamp: e, resolve: t }) => !this.#c(e) || (t(), !1));
	}
	#c(e) {
		let t = this.#r;
		if (!this.#i && t !== void 0) return e - this.#t <= t;
		let n = this.#a, r = this.#o;
		if (n !== void 0 && r !== void 0) {
			let i = t ?? n;
			if (e - this.#t > i && r - this.#t >= i) return !1;
		}
		return this.#a ??= e, this.#o = r === void 0 ? e : Math.max(r, e), !0;
	}
}, Ct = .05;
function W(e, t) {
	return r.Micro.fromSecond(e / t);
}
function wt() {
	return !(typeof SharedArrayBuffer > "u" || typeof crossOriginIsolated < "u" && !crossOriginIsolated);
}
function Tt(e, t, n, r, i = !1) {
	return wt() ? (console.log("[audio] using SharedArrayBuffer audio buffer"), new Et(e, t, n, r, i)) : (console.warn("[audio] SharedArrayBuffer unavailable, falling back to the higher latency postMessage audio buffer. Serve the page cross-origin isolated (Cross-Origin-Opener-Policy: same-origin, Cross-Origin-Embedder-Policy: require-corp) to avoid this."), new Dt(e, t, n, r, i));
}
var Et = class {
	rate;
	channels;
	#e;
	#t;
	#n = Le();
	#r = new Re(this.#n);
	#i = new a(0);
	timestamp = this.#i;
	#a = new a(!0);
	stalled = this.#a;
	#o;
	#s = new i();
	constructor(e, t, n, r, i) {
		this.#e = e, this.channels = t, this.rate = n;
		let a = i ? 0 : Math.ceil(n * D * 1.5 / 1e3), o = Math.max(n, r * 2) + a;
		this.#o = new St(i, W(r, n));
		let s = yt(t, o, n, i);
		this.#t = new xt(s), this.#t.setLatency(r);
		let c = {
			type: "init-shared",
			...s,
			rendered: this.#n
		};
		e.port.postMessage(c), this.#s.interval(() => {
			this.#i.set(this.#t.timestamp), this.#a.set(this.#t.stalled), this.#c();
		}, 50);
	}
	#c() {
		this.#o.observe(this.#t.anchored ? this.#t.timestamp : void 0, this.#t.stalled);
	}
	insert(e, t) {
		this.#t.insert(e, t);
	}
	setLatency(e) {
		if (this.#o.setHeadroom(W(e, this.rate)), this.#t.setLatency(e), this.#t.capacity < e * 1.5) {
			let t = Math.max(this.rate, e * 2);
			this.#t = this.#t.resize(t);
			let n = {
				type: "init-shared",
				...this.#t.init,
				rendered: this.#n
			};
			this.#e.port.postMessage(n);
		}
	}
	truncate(e) {
		this.#t.truncate(e);
	}
	align(e, t, n, r) {
		this.#t.align(e, t, r);
	}
	playhead(e) {
		if (!(!this.#t.anchored || this.#t.stalled)) return {
			timestamp: this.#t.timestamp,
			at: e.currentTime
		};
	}
	rendered(e) {
		if (!this.#t.anchored) return;
		let t = this.#r.at(e);
		if (t !== void 0 && t.timeline === this.#t.timeline) return this.#t.timestampOf(t.read);
	}
	gained() {
		return this.#t.gained;
	}
	reset() {
		this.#t.reset(), this.#o.reset();
	}
	wait(e, t) {
		return this.#c(), this.#o.wait(e, t);
	}
	close() {
		this.#o.close(), this.#s.close();
	}
}, Dt = class {
	rate;
	channels;
	#e;
	#t = new a(0);
	timestamp = this.#t;
	#n = new a(!0);
	stalled = this.#n;
	#r;
	#i = 0;
	#a;
	#o = new ze();
	#s = new i();
	constructor(e, t, n, i, a) {
		this.#e = e, this.channels = t, this.rate = n, this.#r = new St(a, W(i, n));
		let o = {
			type: "init-post",
			channels: t,
			rate: n,
			latency: r.Milli.fromSecond(i / n),
			buffered: a
		};
		e.port.postMessage(o), this.#s.event(e.port, "message", (e) => {
			let t = e.data;
			t?.type === "state" && (this.#t.set(t.timestamp), this.#n.set(t.stalled), t.epoch === this.#i && (this.#a = t, this.#o.add(t.rendered), this.#r.observe(t.anchored ? t.timestamp : void 0, t.stalled)));
		}), e.port.start();
	}
	insert(e, t) {
		let n = {
			type: "data",
			data: t,
			timestamp: e
		};
		this.#e.port.postMessage(n, t.map((e) => e.buffer));
	}
	setLatency(e) {
		this.#r.setHeadroom(W(e, this.rate));
		let t = {
			type: "latency",
			latency: r.Milli.fromSecond(e / this.rate)
		};
		this.#e.port.postMessage(t);
	}
	truncate(e) {
		let t = {
			type: "truncate",
			timestamp: e
		};
		this.#e.port.postMessage(t);
	}
	align(e, t, n, r) {
		let i = {
			type: "align",
			timestamp: e,
			tolerance: t,
			at: n,
			rate: r
		};
		this.#e.port.postMessage(i);
	}
	playhead(e) {
		let t = this.#a;
		if (!(!t?.anchored || t.stalled) && !(e.currentTime - t.at > Ct)) return {
			timestamp: t.timestamp,
			at: t.at
		};
	}
	gained() {
		return this.#a?.gained;
	}
	rendered(e) {
		let t = this.#o.at(e);
		return t === void 0 ? void 0 : t;
	}
	reset() {
		this.#i++, this.#a = void 0, this.#o.clear();
		let e = {
			type: "reset",
			epoch: this.#i
		};
		this.#e.port.postMessage(e), this.#r.reset();
	}
	wait(e, t) {
		return this.#r.wait(e, t);
	}
	close() {
		this.#r.close(), this.#s.close();
	}
}, Ot = 128, kt = 20, At = 1024, jt = 1152, Mt = 576, Nt = 32e3;
function Pt(e) {
	return {
		codec: e.codec,
		container: e.container,
		description: e.description,
		sampleRate: e.sampleRate,
		numberOfChannels: e.numberOfChannels
	};
}
function Ft(e) {
	return {
		broadcast: e.broadcast,
		decoder: Pt(e)
	};
}
function It(e) {
	let t = (e.jitter || Lt(e)) ?? 0, n = Math.ceil(Ot / e.sampleRate * 1e3);
	return r.Milli((e.delay ?? 0) + t + n);
}
function Lt(e) {
	if (e.codec.startsWith("opus")) return kt;
	if (e.codec.startsWith("mp4a")) return Math.ceil(At / e.sampleRate * 1e3);
	if (e.codec === "mp3") {
		let t = e.sampleRate >= Nt ? jt : Mt;
		return Math.ceil(t / e.sampleRate * 1e3);
	}
}
//#endregion
//#region src/audio/handover.ts
var Rt = class {
	#e = !1;
	#t = !1;
	opened() {
		this.#e && (this.#t = !0), this.#e = !0;
	}
	takeover() {
		let e = this.#t;
		return this.#t = !1, e;
	}
}, zt = class {
	#e;
	#t = [];
	#n;
	#r;
	#i;
	constructor(e) {
		this.#e = e;
	}
	push(e) {
		let t = this.#e?.();
		if (!t) return [e];
		let { group: n, frame: r } = e;
		if (this.#n ??= {
			group: n,
			timestamp: r.timestamp
		}, n > this.#n.group) return [...this.flush(), e];
		this.#t.push(e);
		let i = Math.min(this.#r?.oldest ?? r.timestamp, r.timestamp), a = Math.max(this.#r?.newest ?? r.timestamp, r.timestamp);
		return this.#r = {
			oldest: i,
			newest: a
		}, n === this.#n.group && r.timestamp - this.#n.timestamp > t.floor || a - i >= t.maxDelay ? this.flush() : [];
	}
	flush() {
		this.#e = void 0;
		let e = this.#t;
		return this.#t = [], e.sort((e, t) => e.frame.timestamp - t.frame.timestamp);
	}
	admit(e) {
		let { timestamp: t } = e.frame;
		return this.#i !== void 0 && t < this.#i ? !1 : (this.#i = t, !0);
	}
	reset() {
		this.#i = void 0;
	}
}, Bt = new Blob(["//#region src/audio/rendered.ts\n/** Render quanta kept: about 2.7 s at 48 kHz, past any output latency. */\nconst RENDERED = 1024;\n/** AudioWorklet side. */\nvar RenderedWriter = class {\n	#times;\n	#reads;\n	#count;\n	constructor(init) {\n		this.#times = new Float64Array(init.times);\n		this.#reads = new Int32Array(init.reads);\n		this.#count = new Int32Array(init.count);\n	}\n	record(at, read, timeline) {\n		const n = Atomics.load(this.#count, 0);\n		const slot = n % RENDERED;\n		this.#times[slot] = at;\n		this.#reads[slot * 2] = read;\n		this.#reads[slot * 2 + 1] = timeline;\n		Atomics.store(this.#count, 0, n + 1 | 0);\n	}\n};\nObject.assign((value) => value, {\n	zero: 0,\n	fromMicro: (us) => us * 1e3,\n	fromMilli: (ms) => ms * 1e6,\n	fromSecond: (s) => s * 1e9,\n	toMicro: (ns) => ns / 1e3,\n	toMilli: (ns) => ns / 1e6,\n	toSecond: (ns) => ns / 1e9,\n	now: () => performance.now() * 1e6,\n	add: (a, b) => a + b,\n	sub: (a, b) => a - b,\n	mul: (a, b) => a * b,\n	div: (a, b) => a / b,\n	max: (a, b) => Math.max(a, b),\n	min: (a, b) => Math.min(a, b)\n});\n/** Constructors, conversions, and arithmetic for {@link Micro} values. */\nconst Micro = Object.assign((value) => value, {\n	zero: 0,\n	fromNano: (ns) => ns / 1e3,\n	fromMilli: (ms) => ms * 1e3,\n	fromSecond: (s) => s * 1e6,\n	toNano: (us) => us * 1e3,\n	toMilli: (us) => us / 1e3,\n	toSecond: (us) => us / 1e6,\n	now: () => performance.now() * 1e3,\n	add: (a, b) => a + b,\n	sub: (a, b) => a - b,\n	mul: (a, b) => a * b,\n	div: (a, b) => a / b,\n	max: (a, b) => Math.max(a, b),\n	min: (a, b) => Math.min(a, b)\n});\nObject.assign((value) => value, {\n	zero: 0,\n	fromNano: (ns) => ns / 1e6,\n	fromMicro: (us) => us / 1e3,\n	fromSecond: (s) => s * 1e3,\n	toNano: (ms) => ms * 1e6,\n	toMicro: (ms) => ms * 1e3,\n	toSecond: (ms) => ms / 1e3,\n	now: () => performance.now(),\n	add: (a, b) => a + b,\n	sub: (a, b) => a - b,\n	mul: (a, b) => a * b,\n	div: (a, b) => a / b,\n	max: (a, b) => Math.max(a, b),\n	min: (a, b) => Math.min(a, b)\n});\nObject.assign((unitsPerSecond) => {\n	if (!Number.isSafeInteger(unitsPerSecond) || unitsPerSecond <= 0) throw new RangeError(`invalid timescale: ${unitsPerSecond}`);\n	return unitsPerSecond;\n}, {\n	/** One unit per second. */\n	SECOND: 1,\n	/** 1,000 units per second. */\n	MILLI: 1e3,\n	/** 1,000,000 units per second. */\n	MICRO: 1e6,\n	/** 1,000,000,000 units per second. */\n	NANO: 1e9\n});\n/** Constructors, conversions, and arithmetic for {@link Second} values. */\nconst Second = Object.assign((value) => value, {\n	zero: 0,\n	fromNano: (ns) => ns / 1e9,\n	fromMicro: (us) => us / 1e6,\n	fromMilli: (ms) => ms / 1e3,\n	toNano: (s) => s * 1e9,\n	toMicro: (s) => s * 1e6,\n	toMilli: (s) => s * 1e3,\n	now: () => performance.now() / 1e3,\n	add: (a, b) => a + b,\n	sub: (a, b) => a - b,\n	mul: (a, b) => a * b,\n	div: (a, b) => a / b,\n	max: (a, b) => Math.max(a, b),\n	min: (a, b) => Math.min(a, b)\n});\n//#endregion\n//#region src/audio/latency.ts\nfunction headroomSamples(rate) {\n	return Math.ceil(rate / 4);\n}\n//#endregion\n//#region src/audio/slew.ts\nconst SLEW = .003;\nconst SMOOTHING = .25;\nconst START = .006;\nconst STOP = .001;\n/** Turns the alignment errors of a live ring into the speed its reader plays at. */\nvar Slew = class {\n	#rate;\n	#error;\n	#speed = 1;\n	constructor(rate) {\n		this.#rate = rate;\n	}\n	/** Folds in an error in samples, the clock's position less the playhead's, and returns the speed to read at. */\n	update(error) {\n		this.#error = this.#error === void 0 ? error : this.#error + SMOOTHING * (error - this.#error);\n		const seconds = this.#error / this.#rate;\n		if (Math.abs(seconds) > START) this.#speed = 1 + Math.sign(seconds) * SLEW;\n		else if (Math.abs(seconds) < STOP || Math.sign(seconds) !== Math.sign(this.#speed - 1)) this.#speed = 1;\n		return this.#speed;\n	}\n	reset() {\n		this.#error = void 0;\n		this.#speed = 1;\n	}\n};\nconst EDGE = .002;\n/** How many samples a fade takes at `rate`. */\nfunction fadeSamples(rate) {\n	return Math.max(1, Math.round(EDGE * rate));\n}\n/**\n* Fades the edges of a quantum a live reader filled `count` samples of: in from the start when the one before was\n* silent, and out at the end when it ran dry partway. Returns whether this one ends in silence.\n*/\nfunction edges(output, count, rate, silent) {\n	const frames = output[0].length;\n	if (count <= 0) return true;\n	const ramp = fadeSamples(rate);\n	for (const channel of output) {\n		if (silent) for (let i = 0; i < Math.min(ramp, count); i++) channel[i] *= (i + 1) / (ramp + 1);\n		if (count < frames) {\n			const from = Math.max(0, count - ramp);\n			for (let i = from; i < count; i++) channel[i] *= (count - i) / (count - from + 1);\n		}\n	}\n	return count < frames;\n}\n/**\n* Takes the clicks out of what a live reader plays around the moves that aren't its own. A playhead that something\n* else moves, or stops, mid-sound leaves a step in the output: the samples that would have played next are kept and\n* faded out under whatever plays instead. And sound next to a run of exact zeros as long as a fade, which is a gap\n* the writer filled rather than sound, fades out into it and in out of it.\n*/\nvar Declick = class {\n	#ramp;\n	#tail;\n	#kept = 0;\n	#zeros = 0;\n	#rising = 0;\n	constructor(channels, rate) {\n		this.#ramp = fadeSamples(rate);\n		this.#tail = Array.from({ length: channels }, () => new Float32Array(this.#ramp));\n	}\n	/**\n	* Keep what `fill` copies of the samples that would have played next, of the `n` asked; it returns how many.\n	* They fade out under what plays instead, which fades in over a whole ramp however few there were.\n	*/\n	keep(fill) {\n		const kept = fill(this.#tail, this.#ramp);\n		const level = (this.#ramp - this.#rising) / this.#ramp;\n		for (const tail of this.#tail) {\n			for (let i = 0; i < kept; i++) tail[i] *= level * (1 - (i + 1) / (kept + 1));\n			tail.fill(0, kept);\n		}\n		this.#kept = this.#ramp;\n		this.#rising = 0;\n	}\n	/** Lay what was kept under the start of a quantum that holds `count` samples, which fade in over it. */\n	tail(output, count) {\n		const n = Math.min(this.#kept, output[0].length);\n		this.#kept = 0;\n		for (let channel = 0; channel < output.length && n > 0; channel++) {\n			const out = output[channel];\n			const tail = this.#tail[channel];\n			for (let i = 0; i < n; i++) out[i] = (i < count ? out[i] * (i + 1) / (n + 1) : 0) + tail[i];\n		}\n	}\n	/** How many samples a fade takes. */\n	get ramp() {\n		return this.#ramp;\n	}\n	/** Fade out the end of a full quantum that nothing follows, and in whatever sound comes next. */\n	close(output) {\n		const frames = output[0].length;\n		const from = Math.max(0, frames - this.#ramp);\n		for (const channel of output) for (let i = from; i < frames; i++) channel[i] *= (frames - i) / (frames - from + 1);\n		this.#rising = this.#ramp;\n	}\n	/**\n	* Fade in what starts out of zeros in a quantum that holds `count` samples, and the quantum itself when it\n	* `starts` out of the reader's own silence, on into the next quantum if this one is short.\n	*/\n	onset(output, count, starts) {\n		if (starts) {\n			this.#zeros = 0;\n			this.#rising = this.#ramp;\n		}\n		for (let i = 0; i < count; i++) {\n			let zero = true;\n			for (const channel of output) zero &&= channel[i] === 0;\n			if (zero) {\n				this.#zeros++;\n				continue;\n			}\n			if (this.#zeros >= this.#ramp) this.#rising = this.#ramp;\n			this.#zeros = 0;\n			if (this.#rising === 0) continue;\n			const gain = (this.#ramp - this.#rising + 1) / (this.#ramp + 1);\n			for (const channel of output) channel[i] *= gain;\n			this.#rising--;\n		}\n		if (count < output[0].length) this.#zeros = 0;\n	}\n};\n/** The speed in parts per million, as the shared ring keeps it. */\nfunction speedPpm(speed) {\n	return Math.round((speed - 1) * 1e6);\n}\n/**\n* How one render quantum of `frames` reads from a playhead `phase` samples past its integer position at `speed`:\n* the step between the samples it reads and how many whole samples it consumes. Back at unity speed the step\n* lands the playhead on a whole sample, after which reads are exact copies again.\n*/\nfunction plan(phase, speed, frames) {\n	if (speed === 1) {\n		const consumed = Math.round(phase + frames);\n		return {\n			step: (consumed - phase) / frames,\n			consumed,\n			phase: 0\n		};\n	}\n	const end = phase + frames * speed;\n	const consumed = Math.floor(end);\n	return {\n		step: speed,\n		consumed,\n		phase: end - consumed\n	};\n}\n/**\n* Fills `out` with `src` read from `phase` samples past `read`, `step` apart, through a Catmull-Rom spline, which\n* keeps the highs a linear blend would dull. `slot` maps a ring position to its index. It reads one sample before\n* `read` and up to two past the samples `plan` consumes, so a reader needs `consumed + 3` buffered.\n*/\nfunction resample(src, slot, read, phase, step, out) {\n	for (let i = 0; i < out.length; i++) {\n		const position = phase + i * step;\n		const whole = Math.floor(position);\n		const t = position - whole;\n		const at = read + whole;\n		const p0 = src[slot(at - 1)];\n		const p1 = src[slot(at)];\n		const p2 = src[slot(at + 1)];\n		const p3 = src[slot(at + 2)];\n		out[i] = p1 + .5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));\n	}\n}\n//#endregion\n//#region src/audio/stretch.ts\n/** Speeds this far from unity are stretched; closer ones are left to `Slew`. */\nconst STRETCH_ABOVE = .01;\nconst FRAME = .02;\nconst SKIP_MIN = .0025;\nconst SKIP_MAX = .02;\nconst SEARCH = .005;\nconst DECIMATE = 4;\nconst MATCH_HIGH = .9;\nconst PATIENCE = 50;\nconst QUIET = .02;\nconst SILENCE = 1e-6;\nconst QUIET_GAIN = 4;\nconst QUIET_MIN = .5;\nconst QUIET_MAX = 2;\nconst LEVEL_SMOOTHING = .02;\nconst LEVEL_SMOOTHING_QUIET = .002;\nvar Stretch = class {\n	channels;\n	#size;\n	#hop;\n	#search;\n	#least;\n	#most;\n	#window;\n	#region;\n	#fifo;\n	#fifoLength = 0;\n	#tail;\n	#natural;\n	#naturalEnergy = 0;\n	#level;\n	#position = 0;\n	#drift = 0;\n	#held = 0;\n	#engaged = false;\n	#aligned = false;\n	#dry = false;\n	#chunks = [];\n	#chunkHead = 0;\n	constructor(channels, rate) {\n		this.channels = channels;\n		this.#size = 2 * Math.round(FRAME * rate / 2);\n		this.#hop = this.#size / 2;\n		this.#search = Math.round(SEARCH * rate);\n		this.#least = Math.round(SKIP_MIN * rate);\n		this.#most = Math.round(SKIP_MAX * rate);\n		this.#window = new Float32Array(this.#size);\n		for (let i = 0; i < this.#size; i++) this.#window[i] = .5 - .5 * Math.cos(2 * Math.PI * i / this.#size);\n		this.#fifo = Array.from({ length: channels }, () => new Float32Array(this.#size * 2));\n		this.#tail = Array.from({ length: channels }, () => new Float32Array(this.#hop));\n		this.#natural = new Float32Array(Math.ceil(this.#hop / DECIMATE));\n		this.#region = new Float32Array(Math.ceil(this.#most / (DECIMATE / 2)) + 2 * this.#natural.length + 2);\n	}\n	/** Whether a stretch is under way: its output has to play out before the ring is read directly again. */\n	get engaged() {\n		return this.#engaged;\n	}\n	/** The input a call may read past the playhead, beyond what it consumes. */\n	get lookahead() {\n		return this.#size + this.#most;\n	}\n	/** Where in the input, in samples past the playhead, the next sample out of the stretch comes from. */\n	get next() {\n		return this.#chunks.length ? this.#chunks[0] + this.#chunkHead : this.#position;\n	}\n	/**\n	* Copy up to `n` of the samples it would play next into `into` without playing them, and return how many: what\n	* a fade out goes on with when the ring cuts the stretch short.\n	*/\n	peek(into, n) {\n		const fromFifo = Math.min(n, this.#fifoLength);\n		const fromTail = Math.min(n - fromFifo, this.#hop);\n		for (let channel = 0; channel < this.channels; channel++) {\n			into[channel].set(this.#fifo[channel].subarray(0, fromFifo));\n			into[channel].set(this.#tail[channel].subarray(0, fromTail), fromFifo);\n		}\n		return fromFifo + fromTail;\n	}\n	/** Drop the stretch, as when something else moved the playhead. */\n	reset() {\n		this.#engaged = false;\n		this.#aligned = false;\n		this.#dry = false;\n		this.#fifoLength = 0;\n		this.#position = 0;\n		this.#drift = 0;\n		this.#held = 0;\n		this.#chunks = [];\n		this.#chunkHead = 0;\n	}\n	/**\n	* Fill `output` with the input played at `speed`, and return how many input samples that consumed and how many\n	* output samples it filled, or undefined when it isn't under way and won't start: at unity, or with too little input\n	* past the playhead (`available`) to. Once `speed` is back inside `STRETCH_ABOVE`, or the input runs short, it winds\n	* the stretch down and then copies the input through, with `engaged` false once it has; input that runs out\n	* altogether fades the last frame out, and leaves the rest of the output unfilled.\n	*/\n	process(output, speed, read, available) {\n		const frames = output[0].length;\n		const winding = Math.abs(speed - 1) <= STRETCH_ABOVE;\n		if (!this.#engaged) {\n			if (winding || this.lookahead > available) return void 0;\n			this.#engage(read);\n		}\n		while (this.#fifoLength < frames && !this.#aligned) {\n			const start = this.#position;\n			if (!winding && start + this.lookahead <= available) {\n				const loudness = this.#naturalEnergy / (this.#natural.length * this.channels * this.channels);\n				const quiet = this.#quiet(loudness);\n				const most = this.#most - this.#search;\n				this.#drift += this.#hop * (this.#pace(speed, quiet) - 1);\n				this.#drift = Math.min(most, Math.max(-most, this.#drift));\n				const skip = this.#skip(read, start, Math.sign(speed - 1), quiet, loudness < SILENCE);\n				this.#drift -= skip;\n				this.#emit(read, start + skip);\n				this.#position = start + skip + this.#hop;\n				continue;\n			}\n			if (start + this.#size <= available) this.#emit(read, start);\n			else {\n				const last = start + this.#hop <= available;\n				this.#close(read, start, last);\n				this.#dry = !last;\n			}\n			this.#position = start + this.#hop;\n			this.#aligned = true;\n		}\n		const fromFifo = Math.min(frames, this.#fifoLength);\n		for (let channel = 0; channel < this.channels; channel++) {\n			const fifo = this.#fifo[channel];\n			output[channel].set(fifo.subarray(0, fromFifo));\n			fifo.copyWithin(0, fromFifo, this.#fifoLength);\n		}\n		this.#fifoLength -= fromFifo;\n		this.#played(fromFifo);\n		let consumed = this.#position;\n		if (fromFifo < frames) {\n			const direct = this.#dry ? 0 : Math.max(0, Math.min(frames - fromFifo, available - consumed));\n			for (let channel = 0; channel < this.channels; channel++) for (let i = 0; i < direct; i++) output[channel][fromFifo + i] = read(channel, consumed + i);\n			if (this.#dry) consumed -= this.#hop;\n			consumed += direct;\n			this.reset();\n			return {\n				consumed,\n				filled: fromFifo + direct\n			};\n		}\n		this.#position -= consumed;\n		for (let i = 0; i < this.#chunks.length; i++) this.#chunks[i] -= consumed;\n		return {\n			consumed,\n			filled: frames\n		};\n	}\n	#played(played) {\n		while (played > 0 && this.#chunks.length) {\n			const take = Math.min(played, this.#hop - this.#chunkHead);\n			this.#chunkHead += take;\n			played -= take;\n			if (this.#chunkHead === this.#hop) {\n				this.#chunks.shift();\n				this.#chunkHead = 0;\n			}\n		}\n	}\n	#close(read, at, next) {\n		const hop = this.#hop;\n		for (let channel = 0; channel < this.channels; channel++) {\n			const fifo = this.#fifo[channel];\n			const tail = this.#tail[channel];\n			for (let i = 0; i < hop; i++) fifo[this.#fifoLength + i] = tail[i] + (next ? read(channel, at + i) * this.#window[i] : 0);\n			tail.fill(0);\n		}\n		this.#fifoLength += hop;\n		this.#chunks.push(at);\n	}\n	#engage(read) {\n		this.#engaged = true;\n		this.#aligned = false;\n		this.#dry = false;\n		this.#fifoLength = 0;\n		this.#position = 0;\n		this.#drift = 0;\n		this.#held = 0;\n		this.#chunks = [];\n		this.#chunkHead = 0;\n		for (let channel = 0; channel < this.channels; channel++) {\n			const tail = this.#tail[channel];\n			for (let i = 0; i < this.#hop; i++) tail[i] = read(channel, i) * this.#window[this.#hop + i];\n		}\n		this.#follow(read, 0);\n	}\n	#quiet(loudness) {\n		const level = this.#level ?? loudness;\n		const quiet = loudness < SILENCE || loudness < QUIET * level;\n		this.#level = level + (quiet ? LEVEL_SMOOTHING_QUIET : LEVEL_SMOOTHING) * (loudness - level);\n		return quiet;\n	}\n	#pace(speed, quiet) {\n		return quiet ? Math.min(QUIET_MAX, Math.max(QUIET_MIN, 1 + (speed - 1) * QUIET_GAIN)) : speed;\n	}\n	#skip(read, start, direction, quiet, silent) {\n		const want = Math.round(this.#drift) * direction;\n		if (direction === 0 || want < this.#least) return 0;\n		const most = Math.min(want + this.#search, direction > 0 ? this.#most : this.#hop);\n		if (silent) return direction * Math.min(want, most);\n		const step = DECIMATE / 2;\n		const count = Math.floor((most - this.#least) / step) + 1;\n		const length = this.#natural.length;\n		const from = direction > 0 ? start + this.#least : start - (this.#least + (count - 1) * step);\n		const region = this.#region;\n		const samples = count + 2 * (length - 1);\n		for (let i = 0; i < samples; i++) region[i] = this.#mono(read, from + i * step);\n		let best = 0;\n		let score = Number.NEGATIVE_INFINITY;\n		for (let k = 0; k < count; k++) {\n			let dot = 0;\n			let energy = 1e-9;\n			for (let j = 0; j < length; j++) {\n				const v = region[k + 2 * j];\n				dot += v * this.#natural[j];\n				energy += v * v;\n			}\n			const candidate = dot / Math.sqrt(energy);\n			if (candidate > score) {\n				score = candidate;\n				best = k;\n			}\n		}\n		score /= Math.sqrt(this.#naturalEnergy + 1e-9);\n		const range = this.#most - this.#search - this.#least;\n		const patience = 1 - Math.min(1, this.#held / PATIENCE);\n		const need = (MATCH_HIGH - .4 * Math.min(1, (want - this.#least) / range)) * patience;\n		if (!quiet && score < need) {\n			if (want >= this.#least + range) this.#held++;\n			return 0;\n		}\n		this.#held = 0;\n		return direction > 0 ? this.#least + best * step : -(this.#least + (count - 1 - best) * step);\n	}\n	#emit(read, at) {\n		const hop = this.#hop;\n		for (let channel = 0; channel < this.channels; channel++) {\n			const fifo = this.#fifo[channel];\n			const tail = this.#tail[channel];\n			for (let i = 0; i < hop; i++) {\n				fifo[this.#fifoLength + i] = tail[i] + read(channel, at + i) * this.#window[i];\n				tail[i] = read(channel, at + hop + i) * this.#window[hop + i];\n			}\n		}\n		this.#fifoLength += hop;\n		this.#chunks.push(at);\n		this.#follow(read, at + hop);\n	}\n	#follow(read, from) {\n		let energy = 0;\n		for (let j = 0; j < this.#natural.length; j++) {\n			const v = this.#mono(read, from + j * DECIMATE);\n			this.#natural[j] = v;\n			energy += v * v;\n		}\n		this.#naturalEnergy = energy;\n	}\n	#mono(read, i) {\n		let sum = 0;\n		for (let channel = 0; channel < this.channels; channel++) sum += read(channel, i);\n		return sum;\n	}\n};\n//#endregion\n//#region src/audio/ring-buffer.ts\nvar AudioRingBuffer = class {\n	#buffer;\n	#writeIndex = 0;\n	#readIndex = 0;\n	rate;\n	channels;\n	#stalled = true;\n	#buffered;\n	#latencySamples;\n	#anchored = false;\n	#hold = 0;\n	#slew;\n	#speed = 1;\n	#clockRate = 1;\n	#gained = 0;\n	#phase = 0;\n	#stretch;\n	#stretched;\n	#silent = true;\n	#held = false;\n	#expected;\n	#declick;\n	#closed = false;\n	#slot = (position) => {\n		const length = this.#buffer[0].length;\n		return (position % length + length) % length;\n	};\n	constructor(props) {\n		if (props.channels <= 0) throw new Error(\"invalid channels\");\n		if (props.rate <= 0) throw new Error(\"invalid sample rate\");\n		if (props.latency <= 0) throw new Error(\"invalid latency\");\n		this.#latencySamples = Math.ceil(props.rate * Second.fromMilli(props.latency));\n		if (this.#latencySamples === 0) throw new Error(\"empty buffer\");\n		this.rate = props.rate;\n		this.#slew = new Slew(props.rate);\n		this.#declick = new Declick(props.channels, props.rate);\n		this.channels = props.channels;\n		this.#buffered = props.buffered ?? false;\n		const capacity = this.#capacityFor(this.#latencySamples);\n		this.#buffer = [];\n		for (let i = 0; i < this.channels; i++) this.#buffer[i] = new Float32Array(capacity);\n	}\n	#capacityFor(latencySamples) {\n		return this.#buffered ? latencySamples * 2 : latencySamples + headroomSamples(this.rate);\n	}\n	get stalled() {\n		return this.#stalled;\n	}\n	get timestamp() {\n		return Micro.fromSecond(this.#readIndex / this.rate);\n	}\n	/** The media timestamp of the next sample out, which a stretch under way plays behind what it has read. */\n	get emitting() {\n		const behind = this.#stretch?.engaged && this.#stretched === this.#readIndex ? this.#stretch.next : 0;\n		return Micro.fromSecond((this.#readIndex + behind) / this.rate);\n	}\n	/** Whether an insert has anchored the indices since creation or the last reset. */\n	get anchored() {\n		return this.#anchored;\n	}\n	get length() {\n		return this.#writeIndex - this.#readIndex;\n	}\n	get capacity() {\n		return this.#buffer[0]?.length;\n	}\n	resize(latency) {\n		const latencySamples = Math.ceil(this.rate * Second.fromMilli(latency));\n		if (this.#buffered && latencySamples > this.#latencySamples) this.#stalled = true;\n		this.#latencySamples = latencySamples;\n		const newCapacity = this.#capacityFor(this.#latencySamples);\n		if (newCapacity !== this.capacity) this.#reallocate(newCapacity);\n		if (latencySamples > 0 && this.length >= latencySamples) this.#stalled = false;\n	}\n	#reallocate(newCapacity) {\n		if (newCapacity === 0) throw new Error(\"empty buffer\");\n		const newBuffer = [];\n		for (let i = 0; i < this.channels; i++) newBuffer[i] = new Float32Array(newCapacity);\n		const samplesToKeep = Math.min(this.length, newCapacity);\n		if (samplesToKeep > 0) {\n			const copyStart = this.#writeIndex - samplesToKeep;\n			const lead = samplesToKeep < newCapacity && samplesToKeep < this.capacity ? 1 : 0;\n			for (let channel = 0; channel < this.channels; channel++) {\n				const src = this.#buffer[channel];\n				const dst = newBuffer[channel];\n				for (let i = -lead; i < samplesToKeep; i++) {\n					const srcPos = ((copyStart + i) % src.length + src.length) % src.length;\n					const dstPos = ((copyStart + i) % dst.length + dst.length) % dst.length;\n					dst[dstPos] = src[srcPos];\n				}\n			}\n		}\n		this.#buffer = newBuffer;\n		this.#readIndex = this.#writeIndex - samplesToKeep;\n		if (samplesToKeep === 0) this.#stalled = true;\n	}\n	write(timestamp, data) {\n		if (data.length !== this.channels) throw new Error(\"wrong number of channels\");\n		let start = Math.round(Second.fromMicro(timestamp) * this.rate);\n		let samples = data[0].length;\n		if (!this.#anchored) {\n			this.#readIndex = start;\n			this.#writeIndex = start;\n			this.#anchored = true;\n		}\n		let offset = this.#readIndex - start;\n		if (offset > samples) return;\n		else if (offset > 0) {\n			samples -= offset;\n			start += offset;\n		} else offset = 0;\n		const end = start + samples;\n		const overflow = end - this.#readIndex - this.#buffer[0].length;\n		if (overflow >= 0) {\n			this.#stalled = false;\n			this.#readIndex += overflow;\n		}\n		const ramp = fadeSamples(this.rate);\n		const fade = start - this.#writeIndex >= ramp && offset === 0 ? Math.min(ramp, samples) : 0;\n		if (start > this.#writeIndex) {\n			const gapSize = Math.min(start - this.#writeIndex, this.#buffer[0].length);\n			if (gapSize === 1) console.warn(\"floating point inaccuracy detected\");\n			const before = fade > 0 && this.#writeIndex - ramp - this.#readIndex > this.rate * .1 ? ramp : 0;\n			for (let channel = 0; channel < this.channels; channel++) {\n				const dst = this.#buffer[channel];\n				for (let i = 0; i < before; i++) dst[this.#slot(this.#writeIndex - 1 - i)] *= (i + 1) / (ramp + 1);\n				for (let i = 0; i < gapSize; i++) {\n					const writePos = (this.#writeIndex + i) % dst.length;\n					dst[writePos] = 0;\n				}\n			}\n		}\n		for (let channel = 0; channel < this.channels; channel++) {\n			let src = data[channel];\n			src = src.subarray(src.length - samples);\n			const dst = this.#buffer[channel];\n			if (src.length !== samples) throw new Error(\"mismatching number of samples\");\n			for (let i = 0; i < samples; i++) {\n				const writePos = (start + i) % dst.length;\n				dst[writePos] = i < fade ? src[i] * (i + 1) / (ramp + 1) : src[i];\n			}\n		}\n		if (end > this.#writeIndex) this.#writeIndex = end;\n		if (this.length >= this.#latencySamples) this.#stalled = false;\n	}\n	/**\n	* Drop buffered samples at or after `timestamp`, keeping whatever is already due.\n	*\n	* A successor track overwrites the slots its own samples land on, but anything the previous\n	* track wrote beyond them would otherwise still play once the successor runs out.\n	*/\n	truncate(timestamp) {\n		const target = Math.round(Second.fromMicro(timestamp) * this.rate);\n		if (target >= this.#writeIndex) return;\n		this.#writeIndex = Math.max(target, this.#readIndex);\n	}\n	/**\n	* Move the playhead to `timestamp` when it is further than `tolerance` from it: skip ahead to a later one, or\n	* hold in silence until an earlier one comes due. A hold never deepens the ring past its capacity, which the\n	* overflow path would skip straight back off.\n	*/\n	align(timestamp, tolerance, rate = 1) {\n		if (!this.#anchored || this.#stalled) return;\n		const target = Math.round(Second.fromMicro(timestamp) * this.rate);\n		const error = target - (this.#readIndex - this.#hold);\n		this.#clockRate = rate;\n		if (Math.abs(error) <= Second.fromMicro(tolerance) * this.rate) {\n			this.#speed = rate * this.#slew.update(error);\n			return;\n		}\n		this.#slew.reset();\n		this.#speed = rate;\n		if (error > 0) {\n			this.#hold = 0;\n			this.#readIndex = Math.max(this.#readIndex, Math.min(target, this.#writeIndex));\n			return;\n		}\n		this.#hold = Math.max(0, Math.min(-error, this.capacity - this.length));\n	}\n	reset() {\n		this.#hold = 0;\n		this.#slew.reset();\n		this.#speed = 1;\n		this.#phase = 0;\n		this.#readIndex = 0;\n		this.#writeIndex = 0;\n		this.#stalled = true;\n		this.#anchored = false;\n	}\n	/** Samples played off the clock's debt so far, past what the slew read. */\n	get gained() {\n		return this.#gained;\n	}\n	#gain(consumed, frames) {\n		this.#gained += consumed - frames * this.#speed / this.#clockRate;\n	}\n	read(output) {\n		this.#held = false;\n		const silent = this.#silent;\n		const count = this.#fill(output);\n		this.#declick.tail(output, count);\n		this.#silent = this.#held || edges(output, count, this.rate, false);\n		this.#declick.onset(output, count, silent && count > 0);\n		this.#closed = count === output[0].length && !this.#held && this.#gap();\n		if (this.#closed) this.#declick.close(output);\n		return count;\n	}\n	#gap() {\n		const from = this.#expected;\n		if (from === void 0 || from !== this.#readIndex) return false;\n		if (this.#stretch?.engaged && this.#stretched === from) return false;\n		const ramp = this.#declick.ramp;\n		if (this.#writeIndex - from < ramp) return true;\n		for (let i = 0; i < ramp; i++) for (const samples of this.#buffer) if (samples[this.#slot(from + i)] !== 0) return false;\n		return true;\n	}\n	#cut() {\n		const from = this.#expected;\n		if (from === void 0 || this.#silent || this.#closed) return;\n		const stretch = this.#stretch;\n		this.#declick.keep((into, n) => {\n			if (stretch?.engaged && this.#stretched === from) return stretch.peek(into, n);\n			const left = this.#writeIndex - from;\n			const kept = left > 0 && left < n ? left : n;\n			for (let channel = 0; channel < this.channels; channel++) for (let i = 0; i < kept; i++) into[channel][i] = this.#buffer[channel][this.#slot(from + i)];\n			return kept;\n		});\n	}\n	#fill(output) {\n		if (output.length !== this.channels) throw new Error(\"wrong number of channels\");\n		if (this.#stalled || this.#hold > 0 || this.#expected !== void 0 && this.#readIndex !== this.#expected) this.#cut();\n		if (this.#stalled || this.#hold > 0) this.#phase = 0;\n		if (this.#stalled) return 0;\n		if (this.#hold > 0) {\n			this.#hold = Math.max(0, this.#hold - output[0].length);\n			for (const channel of output) channel.fill(0);\n			this.#held = true;\n			return output[0].length;\n		}\n		const frames = output[0].length;\n		this.#stretch ??= new Stretch(this.channels, this.rate);\n		const stretch = this.#stretch;\n		if (this.#stretched !== this.#readIndex) stretch.reset();\n		if (stretch.engaged || Math.abs(this.#speed - 1) > .01) {\n			const buffer = this.#buffer;\n			const at = this.#slot;\n			const read = this.#readIndex;\n			const done = stretch.process(output, this.#speed, (channel, i) => buffer[channel][at(read + i)], this.length);\n			if (done !== void 0) {\n				this.#phase = 0;\n				this.#gain(done.consumed, done.filled);\n				this.#readIndex += done.consumed;\n				this.#stretched = this.#readIndex;\n				this.#expected = this.#readIndex;\n				return done.filled;\n			}\n		}\n		const slewed = Math.abs(this.#speed - 1) > .01 ? 1 : this.#speed;\n		if (slewed !== 1 || this.#phase !== 0) {\n			const next = plan(this.#phase, slewed, frames);\n			if (this.length >= next.consumed + 3) {\n				for (let channel = 0; channel < this.channels; channel++) resample(this.#buffer[channel], this.#slot, this.#readIndex, this.#phase, next.step, output[channel]);\n				if (slewed === this.#speed) this.#gain(next.consumed, frames);\n				this.#readIndex += next.consumed;\n				this.#expected = this.#readIndex;\n				this.#phase = next.phase;\n				return frames;\n			}\n			this.#phase = 0;\n		}\n		const samples = Math.min(this.#writeIndex - this.#readIndex, output[0].length);\n		if (samples === 0) return 0;\n		for (let channel = 0; channel < this.channels; channel++) {\n			const dst = output[channel];\n			const src = this.#buffer[channel];\n			if (dst.length !== output[0].length) throw new Error(\"mismatching number of samples\");\n			for (let i = 0; i < samples; i++) {\n				const readPos = (this.#readIndex + i) % src.length;\n				dst[i] = src[readPos];\n			}\n		}\n		this.#readIndex += samples;\n		this.#expected = this.#readIndex;\n		return samples;\n	}\n};\n//#endregion\n//#region src/audio/shared-ring-buffer.ts\nconst WRITE = 0;\nconst LATENCY = 1;\nconst STALLED = 2;\nconst TIMELINE = 3;\nconst HOLD = 4;\nconst SPEED = 5;\nconst RATE = 6;\nconst GAINED = 7;\nconst CONTROL_SLOTS = 8;\n/**\n* The playhead and its mutation epoch, packed into one 64-bit word: epoch in the high\n* half, read cursor in the low half.\n*\n* They have to move together. The reader samples the ring, copies, and only then publishes, and\n* the writer can rebase the timeline anywhere in between. Checking an epoch and then writing a\n* cursor leaves a window between the two no ordering closes, which is how a stale cursor ends up\n* on a fresh timeline: the playhead lands past WRITE, `read` returns nothing, and `insert` drops\n* everything as too old until WRITE catches up. Packed, the check *is* the write: the reader\n* compare-exchanges the whole word, so a rebase makes its publish fail rather than land.\n*/\nconst CURSOR_MASK = 4294967295n;\nfunction pack(epoch, read) {\n	return BigInt(epoch >>> 0) << 32n | BigInt(read >>> 0);\n}\n/**\n* The mutation epoch. Even while settled, odd while `truncate` retreats WRITE.\n*\n* WRITE lives in a different word, so a retreat cannot move it and the epoch together. Marking\n* the epoch on either side of the retreat is what covers the gap: a reader that snapshotted\n* before the mark finds the word moved and its exchange fails, one that snapshots between the\n* marks sees the odd epoch and renders silence, and one that snapshots after already reads the\n* retreated WRITE. So the writer steps by two on a re-anchor, keeping odd for the retreat alone.\n*/\nfunction epochOf(state) {\n	return Number(state >> 32n) | 0;\n}\n/** Whether a `truncate` is mid-retreat, so WRITE may still describe samples it is dropping. */\nfunction retreating(state) {\n	return (epochOf(state) & 1) !== 0;\n}\n/** The playhead half, back as an i32 so the modular comparisons elsewhere still hold. */\nfunction readOf(state) {\n	return Number(state & CURSOR_MASK) | 0;\n}\n/** Rounds up to a power of two, which is what makes `slot` wrap-invariant. */\nfunction ceilPow2(n) {\n	return n <= 1 ? 1 : 1 << 32 - Math.clz32(n - 1);\n}\n/**\n* Allocate the shared memory for a ring holding at least `capacity` samples per channel.\n*\n* The capacity is rounded up to a power of two so `slot` can mask instead of taking a\n* remainder; read `init.capacity` back rather than assuming the requested value.\n*/\nfunction allocSharedRingBuffer(channels, capacity, rate, buffered = false) {\n	if (channels <= 0) throw new Error(\"invalid channels\");\n	if (capacity <= 0 || capacity > 2 ** 30) throw new Error(\"invalid capacity\");\n	if (rate <= 0) throw new Error(\"invalid sample rate\");\n	capacity = ceilPow2(capacity);\n	const samples = new SharedArrayBuffer(channels * capacity * Float32Array.BYTES_PER_ELEMENT);\n	const control = new SharedArrayBuffer(CONTROL_SLOTS * Int32Array.BYTES_PER_ELEMENT);\n	const state = new SharedArrayBuffer(BigInt64Array.BYTES_PER_ELEMENT);\n	const ctrl = new Int32Array(control);\n	Atomics.store(ctrl, STALLED, 1);\n	return {\n		channels,\n		capacity,\n		rate,\n		samples,\n		control,\n		state,\n		buffered\n	};\n}\n/** Modular i32 max: returns a if a is ahead of b, else b. */\nfunction i32Max(a, b) {\n	return (a - b | 0) > 0 ? a : b;\n}\n/**\n* Maps a sample index to a [0, capacity) array slot.\n*\n* `capacity` is a power of two, so masking is exact for negative indexes and, unlike a\n* remainder, survives the i32 wrap: consecutive indexes stay consecutive slots across\n* 0x7fffffff -> 0x80000000, which is what keeps unread samples from aliasing there.\n*/\nfunction slot(idx, capacity) {\n	return idx & capacity - 1;\n}\nvar SharedRingBuffer = class SharedRingBuffer {\n	channels;\n	capacity;\n	rate;\n	buffered;\n	init;\n	#control;\n	#state;\n	#samples;\n	#anchored = false;\n	#anchor = 0;\n	#position = 0;\n	#lastRead = 0;\n	#slew;\n	#stretch;\n	#stretched;\n	#silent = true;\n	#held = false;\n	#expected;\n	#declick;\n	#closed = false;\n	#phase = 0;\n	#gainedFraction = 0;\n	#slot = (position) => slot(position, this.capacity);\n	/**\n	* Wrap the shared memory described by `init`.\n	*\n	* Pass `previous` in the worklet when this ring replaces one already being read. `resize`\n	* snapshots the playhead on the main thread and hands the replacement over by message, so the\n	* reader keeps draining the old ring in the meantime. Carrying its cursor across means those\n	* samples are not played twice.\n	*/\n	constructor(init, previous) {\n		this.channels = init.channels;\n		this.capacity = init.capacity;\n		this.rate = init.rate;\n		this.buffered = init.buffered;\n		this.init = init;\n		this.#slew = new Slew(init.rate);\n		this.#declick = new Declick(init.channels, init.rate);\n		this.#control = new Int32Array(init.control);\n		this.#state = new BigInt64Array(init.state);\n		this.#samples = [];\n		for (let i = 0; i < this.channels; i++) this.#samples.push(new Float32Array(init.samples, i * this.capacity * Float32Array.BYTES_PER_ELEMENT, this.capacity));\n		if (previous !== void 0) this.#handoff(previous);\n	}\n	/**\n	* Carry `source`'s playhead across, if the replacement is still the timeline it belongs to.\n	*\n	* Truncation changes the mutation epoch but preserves timeline identity. Sample state before\n	* identity: a re-anchor publishes identity first, then replaces state. Either the identity\n	* check rejects the old cursor, the exchange fails, or the re-anchor overwrites the carried\n	* cursor. A truncate only forces a retry, preserving audio consumed since the resize.\n	*/\n	#handoff(source) {\n		if (source.channels !== this.channels || source.rate !== this.rate) return;\n		const timeline = Atomics.load(source.#control, TIMELINE);\n		const from = Atomics.load(source.#state, 0);\n		for (;;) {\n			const state = Atomics.load(this.#state, 0);\n			if (Atomics.load(this.#control, TIMELINE) !== timeline) return;\n			if ((readOf(from) - readOf(state) | 0) <= 0) return;\n			const next = pack(epochOf(state), readOf(from));\n			if (Atomics.compareExchange(this.#state, 0, state, next) === state) return;\n		}\n	}\n	/**\n	* Move the playhead forward to `candidate`, staying on whatever timeline is current.\n	*\n	* Retries while the word changes under it, and never steps backwards. Used by the writer's\n	* overflow path; the reader publishes with its own exchange so it can tell a rebase apart\n	* from losing a race.\n	*/\n	#advance(candidate) {\n		for (;;) {\n			const state = Atomics.load(this.#state, 0);\n			if ((candidate - readOf(state) | 0) <= 0) return;\n			const next = pack(epochOf(state), candidate);\n			if (Atomics.compareExchange(this.#state, 0, state, next) === state) return;\n		}\n	}\n	/**\n	* Step the epoch by `by`, leaving the playhead wherever the reader has taken it.\n	*\n	* Retries while the word changes under it: only the epoch half is the writer's to move.\n	*/\n	#step(by) {\n		for (;;) {\n			const state = Atomics.load(this.#state, 0);\n			const next = pack(epochOf(state) + by | 0, readOf(state));\n			if (Atomics.compareExchange(this.#state, 0, state, next) === state) return;\n		}\n	}\n	/**\n	* Insert audio samples at the given timestamp.\n	* Main thread only. Handles out-of-order writes, gap filling, and overflow.\n	*/\n	insert(timestamp, data) {\n		if (data.length !== this.channels) throw new Error(\"wrong number of channels\");\n		let start = Math.round(Second.fromMicro(timestamp) * this.rate);\n		const originalLength = data[0].length;\n		let offset = 0;\n		if (!this.#anchored) {\n			this.#anchor = start;\n			const epoch = epochOf(Atomics.load(this.#state, 0));\n			Atomics.add(this.#control, TIMELINE, 1);\n			Atomics.store(this.#state, 0, pack(epoch + 2 | 0, 0));\n			Atomics.store(this.#control, WRITE, 0);\n			this.#anchored = true;\n			this.#position = 0;\n			this.#lastRead = 0;\n		}\n		start = start - this.#anchor | 0;\n		const end = start + originalLength | 0;\n		const read = readOf(Atomics.load(this.#state, 0));\n		const behind = read - start | 0;\n		if (behind > 0) {\n			if (behind >= originalLength) return;\n			offset = behind;\n			start = start + behind | 0;\n		}\n		const samples = originalLength - offset;\n		if ((end - read | 0) > this.capacity) this.#advance(end - this.capacity | 0);\n		const write = Atomics.load(this.#control, WRITE);\n		const gap = start - write | 0;\n		const ramp = fadeSamples(this.rate);\n		const fade = gap >= ramp && offset === 0 ? Math.min(ramp, samples) : 0;\n		if (gap > 0) {\n			const gapSize = Math.min(gap, this.capacity);\n			const before = fade > 0 && (write - ramp - read | 0) > this.rate * .1 ? ramp : 0;\n			for (let channel = 0; channel < this.channels; channel++) {\n				const dst = this.#samples[channel];\n				for (let i = 0; i < before; i++) dst[slot(write - 1 - i | 0, this.capacity)] *= (i + 1) / (ramp + 1);\n				for (let i = 0; i < gapSize; i++) dst[slot(write + i | 0, this.capacity)] = 0;\n			}\n		}\n		for (let channel = 0; channel < this.channels; channel++) {\n			const src = data[channel];\n			const dst = this.#samples[channel];\n			for (let i = 0; i < fade; i++) dst[slot(start + i | 0, this.capacity)] = src[i] * (i + 1) / (ramp + 1);\n			for (let i = fade; i < samples; i++) dst[slot(start + i | 0, this.capacity)] = src[offset + i];\n		}\n		Atomics.store(this.#control, WRITE, i32Max(Atomics.load(this.#control, WRITE), end));\n		this.#resume();\n	}\n	#resume() {\n		const read = readOf(Atomics.load(this.#state, 0));\n		const write = Atomics.load(this.#control, WRITE);\n		const latency = Atomics.load(this.#control, LATENCY);\n		if ((write - read | 0) >= latency && latency > 0) Atomics.store(this.#control, STALLED, 0);\n	}\n	/**\n	* Read audio samples into the output buffers.\n	* AudioWorklet only. Returns the number of samples read.\n	*/\n	#gain(consumed, frames, speed) {\n		const rate = 1 + Atomics.load(this.#control, RATE) / 1e6;\n		const gained = this.#gainedFraction + consumed - frames * speed / rate;\n		const whole = Math.round(gained);\n		this.#gainedFraction = gained - whole;\n		if (whole !== 0) Atomics.add(this.#control, GAINED, whole);\n	}\n	/** Samples played off the clock's debt so far, past what the slew read, wrapping at 2^32. Main thread only. */\n	get gained() {\n		return Atomics.load(this.#control, GAINED);\n	}\n	read(output) {\n		this.#held = false;\n		const silent = this.#silent;\n		const count = this.#fill(output);\n		this.#declick.tail(output, count);\n		this.#silent = this.#held || edges(output, count, this.rate, false);\n		this.#declick.onset(output, count, silent && count > 0);\n		this.#closed = count === output[0].length && !this.#held && this.#gap();\n		if (this.#closed) this.#declick.close(output);\n		return count;\n	}\n	#gap() {\n		const from = this.#expected;\n		if (from === void 0 || this.#stretch?.engaged && this.#stretched === from) return false;\n		const ramp = this.#declick.ramp;\n		if ((Atomics.load(this.#control, WRITE) - from | 0) < ramp) return true;\n		for (let i = 0; i < ramp; i++) for (const samples of this.#samples) if (samples[this.#slot(from + i | 0)] !== 0) return false;\n		return true;\n	}\n	#cut() {\n		const from = this.#expected;\n		if (from === void 0 || this.#silent || this.#closed) return;\n		const stretch = this.#stretch;\n		this.#declick.keep((into, n) => {\n			if (stretch?.engaged && this.#stretched === from) return stretch.peek(into, n);\n			const left = Atomics.load(this.#control, WRITE) - from | 0;\n			const kept = left > 0 && left < n ? left : n;\n			for (let channel = 0; channel < this.channels; channel++) for (let i = 0; i < kept; i++) into[channel][i] = this.#samples[channel][this.#slot(from + i | 0)];\n			return kept;\n		});\n	}\n	#fill(output) {\n		const state = Atomics.load(this.#state, 0);\n		if (Atomics.load(this.#control, STALLED) === 1 || retreating(state)) {\n			this.#phase = 0;\n			this.#cut();\n			return 0;\n		}\n		const hold = Atomics.load(this.#control, HOLD);\n		if (hold > 0) {\n			this.#phase = 0;\n			this.#cut();\n			Atomics.compareExchange(this.#control, HOLD, hold, Math.max(0, hold - output[0].length));\n			for (const channel of output) channel.fill(0);\n			this.#held = true;\n			return output[0].length;\n		}\n		let read = readOf(state);\n		const write = Atomics.load(this.#control, WRITE);\n		const latency = Atomics.load(this.#control, LATENCY);\n		const buffered = write - read | 0;\n		if (!this.buffered && latency > 0 && buffered > latency + headroomSamples(this.rate)) {\n			const skipTo = write - latency | 0;\n			if ((skipTo - read | 0) > 0) {\n				read = skipTo;\n				this.#phase = 0;\n			}\n		}\n		const available = write - read | 0;\n		const frames = output[0].length;\n		const speed = 1 + Atomics.load(this.#control, SPEED) / 1e6;\n		if (this.#expected !== void 0 && read !== this.#expected) this.#cut();\n		this.#stretch ??= new Stretch(this.channels, this.rate);\n		const stretch = this.#stretch;\n		if (this.#stretched !== read) stretch.reset();\n		if (stretch.engaged || Math.abs(speed - 1) > .01) {\n			const samples = this.#samples;\n			const at = this.#slot;\n			const done = stretch.process(output, speed, (channel, i) => samples[channel][at(read + i | 0)], available);\n			if (done !== void 0) {\n				this.#phase = 0;\n				const published = pack(epochOf(state), read + done.consumed | 0);\n				if (Atomics.compareExchange(this.#state, 0, state, published) !== state) {\n					for (const channel of output) channel.fill(0);\n					stretch.reset();\n					return 0;\n				}\n				this.#stretched = read + done.consumed | 0;\n				this.#expected = this.#stretched;\n				this.#gain(done.consumed, done.filled, speed);\n				return done.filled;\n			}\n		}\n		const slewed = Math.abs(speed - 1) > .01 ? 1 : speed;\n		if (slewed !== 1 || this.#phase !== 0) {\n			const next = plan(this.#phase, slewed, frames);\n			if (available >= next.consumed + 3) {\n				for (let channel = 0; channel < this.channels; channel++) resample(this.#samples[channel], this.#slot, read, this.#phase, next.step, output[channel]);\n				const published = pack(epochOf(state), read + next.consumed | 0);\n				if (Atomics.compareExchange(this.#state, 0, state, published) !== state) {\n					for (const channel of output) channel.fill(0);\n					this.#phase = 0;\n					return 0;\n				}\n				this.#phase = next.phase;\n				this.#expected = read + next.consumed | 0;\n				if (slewed === speed) this.#gain(next.consumed, frames, speed);\n				return frames;\n			}\n			this.#phase = 0;\n		}\n		const count = Math.min(available, output[0].length);\n		if (count <= 0) {\n			if ((read - readOf(state) | 0) > 0) Atomics.compareExchange(this.#state, 0, state, pack(epochOf(state), read));\n			return 0;\n		}\n		for (let channel = 0; channel < this.channels; channel++) {\n			const src = this.#samples[channel];\n			const dst = output[channel];\n			for (let i = 0; i < count; i++) dst[i] = src[slot(read + i | 0, this.capacity)];\n		}\n		const next = pack(epochOf(state), read + count | 0);\n		if (Atomics.compareExchange(this.#state, 0, state, next) !== state) {\n			for (let channel = 0; channel < this.channels; channel++) output[channel].fill(0, 0, count);\n			return 0;\n		}\n		this.#expected = read + count | 0;\n		return count;\n	}\n	/**\n	* Update the target latency in samples. Main thread only.\n	*\n	* Buffered, a deeper floor parks playback until it refills. Live, the depth isn't held to it: the\n	* clock alignment moves the playhead when it strays, and the floor only decides when a stalled ring\n	* starts again and where an overfull one skips back to.\n	*/\n	setLatency(samples) {\n		const previous = Atomics.exchange(this.#control, LATENCY, samples);\n		if (this.buffered && previous > 0 && samples > previous) {\n			Atomics.store(this.#control, STALLED, 1);\n			this.#step(2);\n		}\n		this.#resume();\n	}\n	/**\n	* Move the playhead to `timestamp` when it is further than `tolerance` from it: skip ahead to a later one, or\n	* hold in silence until an earlier one comes due. A hold never deepens the ring past LATENCY and its headroom,\n	* which the reader would skip straight back off. Main thread only.\n	*/\n	align(timestamp, tolerance, rate = 1) {\n		if (!this.#anchored || this.stalled) return;\n		const target = Math.round(Second.fromMicro(timestamp) * this.rate) - this.#anchor | 0;\n		const error = target - (readOf(Atomics.load(this.#state, 0)) - Atomics.load(this.#control, HOLD)) | 0;\n		if (Math.abs(error) <= Second.fromMicro(tolerance) * this.rate) {\n			Atomics.store(this.#control, RATE, speedPpm(rate));\n			Atomics.store(this.#control, SPEED, speedPpm(rate * this.#slew.update(error)));\n			return;\n		}\n		this.#slew.reset();\n		Atomics.store(this.#control, SPEED, speedPpm(rate));\n		Atomics.store(this.#control, RATE, speedPpm(rate));\n		if (error > 0) {\n			Atomics.store(this.#control, HOLD, 0);\n			const write = Atomics.load(this.#control, WRITE);\n			this.#advance((target - write | 0) > 0 ? write : target);\n			return;\n		}\n		const room = Atomics.load(this.#control, LATENCY) + headroomSamples(this.rate) - this.length;\n		Atomics.store(this.#control, HOLD, Math.max(0, Math.min(-error, room)));\n	}\n	/**\n	* Drop buffered samples at or after `timestamp`, keeping whatever is already due.\n	* Main thread only.\n	*\n	* A successor track overwrites the slots its own samples land on, but anything the previous\n	* track wrote beyond them would otherwise still play once the successor runs out.\n	*/\n	truncate(timestamp) {\n		const target = Math.round(Second.fromMicro(timestamp) * this.rate) - this.#anchor | 0;\n		if ((Atomics.load(this.#control, WRITE) - target | 0) <= 0) return;\n		this.#step(1);\n		for (;;) {\n			const write = Atomics.load(this.#control, WRITE);\n			const clamped = i32Max(target, readOf(Atomics.load(this.#state, 0)));\n			if ((write - clamped | 0) <= 0) break;\n			if (Atomics.compareExchange(this.#control, WRITE, write, clamped) === write) break;\n		}\n		this.#step(1);\n	}\n	/**\n	* Flush buffered samples and re-stall, ready to anchor the next utterance (buffered mode).\n	* Main thread only. The worklet reader sees STALLED and stops until the next insert.\n	*/\n	reset() {\n		this.#anchored = false;\n		Atomics.store(this.#control, STALLED, 1);\n		Atomics.store(this.#control, HOLD, 0);\n		Atomics.store(this.#control, SPEED, 0);\n		Atomics.store(this.#control, RATE, 0);\n		this.#slew.reset();\n		const write = Atomics.load(this.#control, WRITE);\n		const state = Atomics.load(this.#state, 0);\n		Atomics.store(this.#state, 0, pack(epochOf(state), write));\n	}\n	/**\n	* Allocate a new ring with `newCapacity` samples and copy the unread window\n	* [READ, WRITE) plus control state into it. Used when growing capacity so\n	* we don't drop buffered audio. If `newCapacity` is smaller than the unread\n	* span, the oldest samples are truncated.\n	*\n	* Main thread only. `resize()` reads from the source `SharedRingBuffer` and\n	* writes into a freshly allocated buffer from `allocSharedRingBuffer`, so it\n	* relies on the same invariant as `insert()`: no concurrent main-thread\n	* writers. The AudioWorklet reader is tolerated via the CAS discipline used\n	* by READ/WRITE elsewhere.\n	*/\n	resize(newCapacity) {\n		const init = allocSharedRingBuffer(this.channels, newCapacity, this.rate, this.buffered);\n		const dst = new SharedRingBuffer(init);\n		dst.#anchored = this.#anchored;\n		dst.#anchor = this.#anchor;\n		dst.#slew = this.#slew;\n		const state = Atomics.load(this.#state, 0);\n		const read = readOf(state);\n		const write = Atomics.load(this.#control, WRITE);\n		const latency = Atomics.load(this.#control, LATENCY);\n		const stalled = Atomics.load(this.#control, STALLED);\n		const available = write - read | 0;\n		const copyCount = Math.max(0, Math.min(available, dst.capacity));\n		const copyStart = write - copyCount | 0;\n		const lead = copyCount < dst.capacity && copyCount < this.capacity ? 1 : 0;\n		for (let channel = 0; channel < this.channels; channel++) {\n			const src = this.#samples[channel];\n			const out = dst.#samples[channel];\n			for (let i = -lead; i < copyCount; i++) {\n				const idx = copyStart + i | 0;\n				out[slot(idx, dst.capacity)] = src[slot(idx, this.capacity)];\n			}\n		}\n		Atomics.store(dst.#control, TIMELINE, Atomics.load(this.#control, TIMELINE));\n		Atomics.store(dst.#state, 0, pack(epochOf(state), copyStart));\n		Atomics.store(dst.#control, WRITE, write);\n		Atomics.store(dst.#control, LATENCY, latency);\n		Atomics.store(dst.#control, STALLED, stalled);\n		Atomics.store(dst.#control, HOLD, Atomics.load(this.#control, HOLD));\n		Atomics.store(dst.#control, SPEED, Atomics.load(this.#control, SPEED));\n		Atomics.store(dst.#control, RATE, Atomics.load(this.#control, RATE));\n		Atomics.store(dst.#control, GAINED, Atomics.load(this.#control, GAINED));\n		dst.#position = this.#foldRead(read) + (copyStart - read | 0);\n		dst.#lastRead = copyStart;\n		return dst;\n	}\n	/**\n	* Fold an observed READ into `#position`, so the returned offset keeps counting up across\n	* the i32 wrap. Idempotent: folding the same value twice adds a zero delta.\n	*/\n	#foldRead(read) {\n		this.#position += read - this.#lastRead | 0;\n		this.#lastRead = read;\n		return this.#position;\n	}\n	/** `#foldRead` against the current READ. */\n	#unwrapRead() {\n		return this.#foldRead(readOf(Atomics.load(this.#state, 0)));\n	}\n	/**\n	* Current playback timestamp derived from READ position.\n	*\n	* Main thread only, and stateful: it advances the unwrapped read position, so it has to be\n	* polled rather than sampled once. See `#position`.\n	*/\n	get timestamp() {\n		return Micro.fromSecond((this.#anchor + this.#unwrapRead()) / this.rate);\n	}\n	/** Where the next sample out comes from and the timeline it's on, to record what it renders. AudioWorklet only. */\n	get cursor() {\n		const read = readOf(Atomics.load(this.#state, 0));\n		return {\n			read: read + (this.#stretch?.engaged && this.#stretched === read ? Math.round(this.#stretch.next) : 0) | 0,\n			timeline: Atomics.load(this.#control, TIMELINE)\n		};\n	}\n	/** The timeline the ring is on, which a re-anchor moves to the next. */\n	get timeline() {\n		return Atomics.load(this.#control, TIMELINE);\n	}\n	/**\n	* The media timestamp of a read position the reader reported, on the current timeline, between two samples if it\n	* lies there. Main thread only.\n	*/\n	timestampOf(read) {\n		const whole = Math.floor(read);\n		const offset = (whole - readOf(Atomics.load(this.#state, 0)) | 0) + (read - whole);\n		return Micro.fromSecond((this.#anchor + this.#unwrapRead() + offset) / this.rate);\n	}\n	/** Whether an insert has anchored the ring since it was created or reset. Main thread only. */\n	get anchored() {\n		return this.#anchored;\n	}\n	/** Whether the buffer is stalled (waiting to fill). */\n	get stalled() {\n		return Atomics.load(this.#control, STALLED) === 1;\n	}\n	/**\n	* Number of buffered samples (WRITE - READ).\n	*\n	* Non-atomic: WRITE and READ are loaded separately, so a concurrent\n	* writer/reader can make the two loads inconsistent. Intended for\n	* tests and diagnostics, not control-flow decisions.\n	*/\n	get length() {\n		return Atomics.load(this.#control, WRITE) - readOf(Atomics.load(this.#state, 0)) | 0;\n	}\n};\n//#endregion\n//#region src/audio/render-worklet.ts\nvar Render = class extends AudioWorkletProcessor {\n	#backend;\n	#underflow = 0;\n	#stateCounter = 0;\n	#epoch = 0;\n	#rendered;\n	#log = [];\n	constructor() {\n		super();\n		this.port.onmessage = (event) => {\n			const msg = event.data;\n			if (msg.type === \"init-shared\") {\n				console.log(\"[audio-worklet] init-shared: using SharedArrayBuffer path\");\n				const previous = this.#backend instanceof SharedRingBuffer ? this.#backend : void 0;\n				this.#backend = new SharedRingBuffer(msg, previous);\n				this.#rendered = new RenderedWriter(msg.rendered);\n				this.#underflow = 0;\n			} else if (msg.type === \"init-post\") {\n				console.log(\"[audio-worklet] init-post: using postMessage path\");\n				this.#backend = new AudioRingBuffer(msg);\n				this.#underflow = 0;\n			} else if (msg.type === \"data\") {\n				if (this.#backend instanceof AudioRingBuffer) this.#backend.write(msg.timestamp, msg.data);\n			} else if (msg.type === \"latency\") {\n				if (this.#backend instanceof AudioRingBuffer) this.#backend.resize(msg.latency);\n			} else if (msg.type === \"align\") {\n				if (this.#backend instanceof AudioRingBuffer) {\n					const late = Math.max(0, currentTime - msg.at) * 1e6 * msg.rate;\n					this.#backend.align(msg.timestamp + late, msg.tolerance, msg.rate);\n				}\n			} else if (msg.type === \"truncate\") {\n				if (this.#backend instanceof AudioRingBuffer) this.#backend.truncate(msg.timestamp);\n			} else if (msg.type === \"reset\") {\n				if (this.#backend instanceof AudioRingBuffer) this.#backend.reset();\n				this.#epoch = msg.epoch;\n			}\n		};\n	}\n	process(_inputs, outputs, _parameters) {\n		const output = outputs[0];\n		const backend = this.#backend;\n		if (backend instanceof SharedRingBuffer) {\n			const cursor = backend.cursor;\n			this.#rendered?.record(currentTime, cursor.read, cursor.timeline);\n		} else if (backend?.anchored) this.#log.push(currentTime, backend.emitting);\n		const samplesRead = backend?.read(output) ?? 0;\n		if (samplesRead < output[0].length) this.#underflow += output[0].length - samplesRead;\n		else if (this.#underflow > 0 && backend) {\n			console.debug(`audio underflow: ${Math.round(1e3 * this.#underflow / backend.rate)}ms`);\n			this.#underflow = 0;\n		}\n		if (backend instanceof AudioRingBuffer) {\n			this.#stateCounter++;\n			if (this.#stateCounter >= 5) {\n				this.#stateCounter = 0;\n				const state = {\n					type: \"state\",\n					timestamp: backend.timestamp,\n					stalled: backend.stalled,\n					anchored: backend.anchored,\n					at: currentTime + output[0].length / sampleRate,\n					rendered: this.#log,\n					gained: Math.round(backend.gained),\n					epoch: this.#epoch\n				};\n				this.port.postMessage(state);\n				this.#log = [];\n			}\n		}\n		return true;\n	}\n};\nregisterProcessor(\"render\", Render);\n//#endregion\n"], { type: "application/javascript" }), Vt = URL.createObjectURL(Bt), Ht = class {
	#e = 0;
	#t;
	#n;
	#r;
	#i = 0;
	#a;
	get end() {
		return this.#t;
	}
	carry(e) {
		this.#e = e;
	}
	get discontinuity() {
		return this.#e;
	}
	clear(e = 0) {
		this.#e = 0, this.#t = void 0, this.#i = e, this.#o();
	}
	update(e) {
		let t = e.discontinuity !== this.#e;
		return t && (this.#e = e.discontinuity, this.#t = void 0, this.#o()), e.frame && e.group !== this.#n && (this.#t = void 0), e.frame && this.#r === void 0 && (this.#r = e.frame.timestamp), e.end !== void 0 && (this.#t = e.end, this.#n = e.group), t;
	}
	span(e) {
		let t = this.#r ?? e.timestamp;
		this.#r = t;
		let n = Math.floor(this.#i * e.sampleRate / 48e3), r = this.#a ?? n, i = Math.min(r, e.numberOfFrames);
		this.#a = r - i;
		let a = Math.round(n * 1e6 / e.sampleRate), o = Math.max(t, e.timestamp - a), s = e.numberOfFrames - i;
		if (this.#t !== void 0) {
			if (this.#t <= o) s = 0;
			else {
				let t = this.#t - o, n = Math.round(t * e.sampleRate / 1e6);
				s = Math.min(s, n);
			}
		}
		return {
			timestamp: o,
			frameOffset: i,
			frames: s
		};
	}
	#o() {
		this.#r = void 0, this.#a = void 0;
	}
}, Ut = 5e3, Wt = class {
	#e;
	reset() {
		this.#e = void 0;
	}
	next(e, t, n) {
		let r = this.#e, i = r === void 0 ? 0 : e - r, a = n === void 0 ? Math.abs(i) > Ut : i > 12e4 || i < -4e4, o = a || n === void 0 || i < n / 2 ? 0 : Math.floor((i + n / 2) / n);
		return this.#e = t === void 0 ? void 0 : a || r === void 0 || n === void 0 ? e + t : r + o * n + t, {
			restart: a,
			conceal: o,
			from: r ?? e
		};
	}
}, Gt = 3, Kt = 3, qt = 30, Jt = 8, Yt = class {
	#e;
	#t;
	#n;
	#r = [];
	check(e, t, n, r = 0) {
		let i = this.#e !== void 0 && t > this.#e, a = this.#t === void 0 || n === void 0 ? 0 : n - this.#t, o = a - (r - (this.#n ?? r)), s = a > Jt && o > Math.max(Jt, a / 2);
		return this.#e = t, n !== void 0 && (this.#t = n, this.#n = r), e < Gt || !(i || s) || (this.#r = this.#r.filter((t) => e - t < qt), this.#r.push(e), this.#r.length < Kt) ? !1 : (this.#r = [], !0);
	}
}, Xt = class {
	#e;
	constructor(e) {
		this.#e = e;
	}
	drop() {
		return this.#e !== 0 && (this.#e--, !0);
	}
}, Zt = 3, Qt = 5e3, $t = 1e3, en = 3e4;
function tn(e, t) {
	if (e.codec === "opus") {
		let e = nn(t);
		return e && e.frame * e.count;
	}
	if (e.codec.startsWith("mp4a") && e.sampleRate) return 1024e6 / e.sampleRate;
}
function nn(e) {
	let t = e[0];
	if (t === void 0) return;
	let n = t >> 3, r = n < 12 ? [
		1e4,
		2e4,
		4e4,
		6e4
	][n % 4] : n < 16 ? [1e4, 2e4][n % 2] : [
		2500,
		5e3,
		1e4,
		2e4
	][n % 4], i = t & 3, a = i === 0 ? 1 : i < 3 ? 2 : (e[1] ?? 0) & 63;
	return r && a ? {
		frame: r,
		count: a
	} : void 0;
}
var rn = 2e3, G = globalThis.performance, an = 5e-4, on = [
	.03,
	.05,
	.1
], sn = 1e3, cn = 1e3, ln = typeof navigator < "u" && /Firefox\//.test(navigator.userAgent), un, dn = 0;
function fn(e) {
	return [...e].sort((e, t) => e - t)[e.length >> 1];
}
function pn(e) {
	let t = mn();
	if (t !== void 0) return t;
	if (un === void 0) {
		let t = new AudioContext({
			latencyHint: "interactive",
			sampleRate: e
		});
		un = t.baseLatency || 0, t.close();
	}
	return Math.max(un * 2 + an, dn);
}
function mn() {
	let e = typeof location > "u" ? null : new URLSearchParams(location.search).get("buffer");
	if (e === "interactive" || e === "balanced" || e === "playback") return e;
	let t = Number(e);
	return e && Number.isFinite(t) && t > 0 ? t / 1e3 : void 0;
}
var hn = 3e4, gn = 250, _n = 1e3, vn = r.Milli(10), yn = 5, bn = 21, xn = class {
	in;
	source;
	sync;
	#e = {
		context: new a(void 0),
		root: new a(void 0),
		sampleRate: new a(void 0),
		stats: new a(void 0),
		timestamp: new a(void 0),
		stalled: new a(!0),
		buffered: new a([])
	};
	out = s(this.#e);
	#t = new a([]);
	#n;
	#r = new a(void 0);
	#i = new Ht();
	#a;
	#o = new Rt();
	#s;
	#c;
	#l = new Wt();
	#u = new x();
	#d = new a(void 0);
	#f;
	#p = new a(0);
	#m = 0;
	#h = new i();
	#g;
	#_;
	constructor(e) {
		this.in = { enabled: o(e?.enabled ?? !0) }, this.source = e.source, this.sync = e.sync, this.#h.cleanup(this.sync.register(this.source.out.jitter)), this.#h.cleanup(this.sync.registerOutput(this.#d)), this.#h.cleanup(this.sync.registerCushion(() => {
			let e = this.#e.timestamp.peek(), t = this.#e.buffered.peek();
			if (e === void 0 || !this.in.enabled.peek()) return;
			let n = t.at(-1)?.end;
			return n === void 0 ? r.Milli.zero : r.Milli.sub(n, e);
		})), this.#g = this.#h.computed((e) => {
			let t = e.get(this.source.out.config);
			return t ? Ft(t) : void 0;
		}), this.#_ = this.#h.computed((e) => {
			let t = e.get(this.source.out.config);
			return t ? Pt(t) : void 0;
		}), this.#h.run(this.#y.bind(this)), this.#h.run(this.#b.bind(this)), this.#h.run(this.#x.bind(this)), this.#h.run(this.#S.bind(this)), this.#h.run(this.#C.bind(this)), this.#h.run(this.#w.bind(this)), this.#h.run(this.#E.bind(this)), this.#h.run(this.#v.bind(this));
	}
	#v(e) {
		if (!e.get(this.in.enabled) || e.get(this.sync.out.instant)) return;
		let t, n, r = -Infinity;
		e.interval(() => {
			let e = this.#e.timestamp.peek(), i = e !== void 0 && this.#e.buffered.peek().some((t) => t.end > e + $t);
			if (e !== t || !i) {
				t = e, n = void 0;
				return;
			}
			if (n ??= G.now(), G.now() - n < Qt) return;
			n = void 0;
			let a = this.#e.context.peek();
			if (console.warn("audio: playhead wedged", {
				at: e,
				stalled: this.#e.stalled.peek(),
				context: a?.state
			}), a && a.state !== "running") {
				a.resume().catch(() => {});
				return;
			}
			G.now() - r < en || (r = G.now(), this.#p.update((e) => e + 1));
		}, 1e3);
	}
	#y(e) {
		let t = e.get(this.#_);
		if (!t) return;
		e.get(this.#p);
		let n = e.get(this.#r) ?? t.sampleRate, i = t.numberOfChannels;
		e.set(this.#e.sampleRate, n);
		let a = pn(n), o = new AudioContext({
			latencyHint: a,
			sampleRate: n
		});
		this.#m = typeof a == "number" ? a : 0, e.set(this.#e.context, o), e.cleanup(() => o.close()), e.spawn(async () => {
			if (!await e.race(o.audioWorklet.addModule(Vt).then(() => !0))) return;
			let t = new AudioWorkletNode(o, "render", {
				channelCount: i,
				channelCountMode: "explicit",
				outputChannelCount: [i]
			});
			e.cleanup(() => t.disconnect());
			let a = this.sync.out.delay.peek(), s = He(n, a), c = this.sync.out.buffered.peek(), l = Tt(t, i, n, s, c);
			this.#n = l, e.cleanup(() => {
				l.close(), this.#n = void 0;
			}), e.run((e) => {
				let t = r.Milli.fromMicro(e.get(l.timestamp));
				this.#e.timestamp.set(t), this.#F(t);
			}), e.run((e) => {
				this.#e.stalled.set(e.get(l.stalled));
			}), e.set(this.#e.root, t);
		});
	}
	#b(e) {
		if (!e.get(this.in.enabled)) return;
		if (e.get(this.sync.out.instant)) {
			this.reset();
			return;
		}
		let t = e.get(this.#e.context);
		t && d.Gesture.unlock(e, t);
	}
	#x(e) {
		if (!e.get(this.#e.root)) return;
		let t = this.#n;
		if (!t) return;
		let n = r.Milli.sub(e.get(this.#d) ?? r.Milli.zero, e.get(this.sync.out.presentation)), i = r.Milli.add(e.get(this.sync.out.delay), e.get(this.sync.out.debt));
		t.setLatency(He(t.rate, r.Milli.sub(i, n)));
	}
	#S(e) {
		let t = e.get(this.#e.context);
		if (!t) return;
		let n = typeof e.get(this.sync.in.delay) != "number" && !e.get(this.sync.out.instant) && !e.get(this.sync.out.buffered), i = [], a = () => {
			i.push(((t.outputLatency || 0) + (t.baseLatency || 0)) * 1e3), i.length > yn && i.shift();
			let e = r.Milli(fn(i)), a = this.#f;
			(a === void 0 || Math.abs(e - a) >= vn) && (this.#f = e), n && this.#d.set(this.#f);
		};
		a(), e.interval(a, _n), e.cleanup(() => {
			this.#f = void 0, this.#d.set(void 0);
		});
	}
	#C(e) {
		let t = e.get(this.#e.context);
		if (!t || mn() !== void 0) return;
		let n = new Yt();
		e.interval(() => {
			let e = t.playbackStats;
			if (!e || t.state !== "running") return;
			let { contextTime: r, performanceTime: i } = t.getOutputTimestamp(), a = r !== void 0 && i && i <= G.now() ? i - r * 1e3 : void 0, o = (t.outputLatency || 0) * 1e3;
			if (!n.check(t.currentTime, e.underrunEvents, a, o)) return;
			let s = Math.max(t.baseLatency, this.#m), c = on.find((e) => e > s + an);
			if (c === void 0) return;
			let l = Math.round(t.baseLatency * 1e3);
			console.warn(`audio: output keeps underrunning with a ${l}ms buffer, trying ${c * 1e3}ms`), dn = Math.max(dn, c), this.#p.update((e) => e + 1);
		}, sn);
	}
	#w(e) {
		let t = e.get(this.#e.root), n = e.get(this.#e.context);
		if (!t || !n || !e.get(this.in.enabled) || e.get(this.sync.out.instant) || e.get(this.sync.out.buffered)) return;
		let i, a, o = !1, s = [], c = () => {
			let e = this.#n;
			if (!(!e || n.state !== "running" || o)) {
				o = !0;
				try {
					l(e);
				} finally {
					o = !1;
				}
			}
		}, l = (e) => {
			let t = e.gained();
			this.sync.pay(t === void 0 || a === void 0 ? void 0 : 1e3 * (t - a | 0) / e.rate), a = t, s.push(G.now() - n.currentTime * 1e3), s.length > bn && s.shift();
			let o = e.playhead(n);
			if (o === void 0) return;
			let c = i === void 0, l = i !== void 0 && o.timestamp > i;
			i = o.timestamp;
			let u = o.at * 1e3 + fn(s) + (this.#f ?? 0), d = () => {
				let e = this.sync.goalIn(u - G.now() - this.sync.out.presentation.peek());
				return e === void 0 ? void 0 : r.Micro.fromMilli(e);
			}, f = d();
			if (f === void 0 || c && Math.abs(f - o.timestamp) <= 12e4) return;
			let p = this.sync.out.rate.peek(), m = Math.abs(p - 1) > .01 ? hn * 2 : hn;
			if (l && f - o.timestamp > m) {
				if (this.sync.owe(r.Milli.fromMicro(f - o.timestamp)), f = d(), f === void 0) return;
			} else if (l && o.timestamp - f > m && (this.sync.lead(r.Milli.fromMicro(o.timestamp - f)), f = d(), f === void 0)) return;
			e.align(f, m, o.at, this.sync.out.rate.peek());
		};
		e.interval(c, gn), e.cleanup(this.sync.registerMaster(() => {
			let e = this.#n;
			if (!e || n.state !== "running") return;
			let t = this.#T(n), i = t === void 0 ? void 0 : e.rendered(t);
			if (i === void 0) return;
			let a = this.sync.out.presentation.peek() * this.sync.clockRate;
			return r.Milli(r.Milli.fromMicro(i) + a);
		})), e.cleanup(this.sync.out.rate.changed(c));
	}
	#T(e) {
		let t = e.getOutputTimestamp?.();
		if (t?.performanceTime && t.contextTime !== void 0) {
			let n = t.performanceTime + (ln ? (e.outputLatency || 0) * 1e3 : 0), r = G.now() - n;
			return Math.abs(r) > cn ? void 0 : t.contextTime + Math.max(0, r) / 1e3;
		}
		return e.currentTime - (this.#f ?? 0) / 1e3;
	}
	#E(e) {
		if (e.get(this.#u.count), !e.get(this.in.enabled) || e.get(this.sync.out.instant)) return;
		let t = e.get(this.source.in.broadcast);
		if (!t) return;
		let n = e.get(this.source.out.track);
		if (!n) return;
		let r = e.get(this.#g);
		if (!r) return;
		let i = r.decoder, a = t.relativeBroadcast(e, r.broadcast);
		if (!a) return;
		this.#o.opened(), this.#c = void 0;
		let o = v(e, {
			broadcast: a,
			track: n,
			priority: c.PRIORITY.audio,
			maxAge: this.sync.out.backlog
		});
		o && (i.container.kind === "cmaf" ? this.#O(e, o, i) : this.#D(e, o, i));
	}
	#D(e, t, n) {
		let i = n.codec === "opus" && n.description ? d.Opus.preSkip(d.Hex.toBytes(n.description)) : 0;
		this.#i.clear(i), this.#a = void 0;
		let a = n.container.kind === "loc" ? new u.Loc.Format("audio") : new u.Legacy.Format(n), o = new u.Consumer(t, {
			format: a,
			maxAge: this.sync.out.backlog,
			patience: this.sync.out.patience
		});
		e.cleanup(() => o.close()), e.run((e) => {
			let t = e.get(o.buffered), n = e.get(this.#t);
			this.#e.buffered.update(() => u.mergeBufferedRanges(t, n));
		}), e.spawn(async () => {
			if (!await d.Libav.polyfill()) return;
			let t = new Xt(Zt), i = new AudioDecoder({
				output: (e) => {
					let n = this.#i.span(e);
					if (t.drop()) {
						e.close();
						return;
					}
					this.#M(e, n);
				},
				error: (e) => console.error("audio decoder error", e)
			});
			e.cleanup(() => {
				i.state !== "closed" && i.close();
			});
			let a = n.codec === "opus" ? void 0 : n.description ? d.Hex.toBytes(n.description) : void 0, s = {
				codec: n.codec,
				sampleRate: n.sampleRate,
				numberOfChannels: n.numberOfChannels,
				description: a
			};
			i.configure(s);
			let c = this.#k(), l;
			for (;;) {
				let t = await y(o);
				if ((t === void 0 || t.end !== void 0 || t.discontinuity !== (l ?? t.discontinuity)) && !await this.#A(e, i, s, c, c.flush()) || !t) break;
				if (l = t.discontinuity, t.frame === void 0 || t.end !== void 0) {
					this.#I(t) && (i.reset(), i.configure(s), c.reset());
					continue;
				}
				let { frame: n } = t, a = r.Milli.fromMicro(n.timestamp);
				if (this.sync.received(a, "audio"), this.#u.ok(), this.#e.stats.update((e) => ({ bytesReceived: (e?.bytesReceived ?? 0) + n.payload.byteLength })), !await this.#A(e, i, s, c, c.push({
					...t,
					frame: n
				}))) break;
			}
			this.#u.schedule(e, "audio");
		});
	}
	#O(e, t, n) {
		if (n.container.kind !== "cmaf") return;
		let i = _(n.container.init), a = u.Cmaf.decodeInitSegment(i), o = n.description ? d.Hex.toBytes(n.description) : a.description, s = n.codec === "opus" && o ? d.Opus.preSkip(o) : 0;
		this.#i.clear(s), this.#a = void 0;
		let c = n.codec === "opus" ? void 0 : n.description ? d.Hex.toBytes(n.description) : a.description, l = new u.Consumer(t, {
			format: new u.Cmaf.Format(a),
			maxAge: this.sync.out.backlog,
			patience: this.sync.out.patience
		});
		e.cleanup(() => l.close()), e.run((e) => {
			let t = e.get(l.buffered), n = e.get(this.#t);
			this.#e.buffered.update(() => u.mergeBufferedRanges(t, n));
		}), e.spawn(async () => {
			if (!await d.Libav.polyfill()) return;
			let t = new AudioDecoder({
				output: (e) => this.#M(e),
				error: (e) => console.error("audio decoder error", e)
			});
			e.cleanup(() => {
				t.state !== "closed" && t.close();
			});
			let i = {
				codec: n.codec,
				sampleRate: n.sampleRate,
				numberOfChannels: n.numberOfChannels,
				description: c
			};
			t.configure(i);
			let a = this.#k(), o;
			for (;;) {
				let n = await y(l);
				if ((n === void 0 || n.end !== void 0 || n.discontinuity !== (o ?? n.discontinuity)) && !await this.#A(e, t, i, a, a.flush()) || !n) break;
				if (o = n.discontinuity, n.frame === void 0) {
					this.#I(n) && (t.reset(), t.configure(i), a.reset());
					continue;
				}
				let { frame: s } = n, c = r.Milli.fromMicro(s.timestamp);
				if (this.sync.received(c, "audio"), this.#u.ok(), this.#e.stats.update((e) => ({ bytesReceived: (e?.bytesReceived ?? 0) + s.payload.byteLength })), !await this.#A(e, t, i, a, a.push({
					...n,
					frame: s
				}))) break;
			}
			this.#u.schedule(e, "audio");
		});
	}
	#k() {
		return this.sync.out.buffered.peek() ? new zt(() => ({
			floor: r.Micro.fromMilli(this.sync.out.delay.peek()),
			maxDelay: r.Micro.fromMilli(this.sync.out.maxAge.peek())
		})) : new zt(void 0);
	}
	async #A(e, t, n, r, i) {
		for (let a of i) {
			if (this.#I(a) && (t.reset(), t.configure(n), r.reset()), !r.admit(a)) continue;
			let { frame: i } = a, o = tn(n, i.payload), s = n.codec === "opus" ? this.#c?.frame : void 0, c = this.#l.next(i.timestamp, o, s);
			if (c.restart && (t.reset(), t.configure(n), this.#c = void 0, this.#s = void 0), await this.#n?.wait(i.timestamp, e.abort), t.state === "closed") return !1;
			n.codec === "opus" && this.#j(t, i, c), t.decode(new EncodedAudioChunk({
				type: "key",
				data: i.payload,
				timestamp: i.timestamp
			}));
		}
		return !0;
	}
	#j(e, t, n) {
		let r = this.#c;
		for (let t = 0; r && t < n.conceal; t++) {
			let i = n.from + t * r.frame;
			e.decode(new EncodedAudioChunk({
				type: "key",
				timestamp: i,
				data: new Uint8Array([r.toc & 252])
			}));
		}
		let i = nn(t.payload);
		this.#c = i && {
			frame: i.frame,
			toc: t.payload[0]
		};
	}
	#M(e, t = this.#i.span(e)) {
		let { frameOffset: n, frames: i } = t, { timestamp: a } = t, o = this.#s;
		o !== void 0 && Math.abs(a - o) <= rn && (a = o);
		let s = r.Milli.fromMicro(a);
		if (i === 0) {
			e.close();
			return;
		}
		let c = this.#n;
		if (!c) {
			e.close();
			return;
		}
		if (e.sampleRate !== c.rate) {
			this.#r.set(e.sampleRate), e.close();
			return;
		}
		let l = i / e.sampleRate * 1e6;
		this.#s = a + l;
		let u = r.Milli.fromMicro(l), d = r.Milli.add(s, u);
		this.#o.takeover() && (c.truncate(a), this.#P(s)), this.#N(s, d);
		let f = Math.min(e.numberOfChannels, c.channels), p = [];
		for (let t = 0; t < f; t++) {
			let r = new Float32Array(i);
			e.copyTo(r, {
				format: "f32-planar",
				planeIndex: t,
				frameOffset: n,
				frameCount: i
			}), p.push(r);
		}
		c.insert(a, p), e.close();
	}
	#N(e, t) {
		e > t || this.#t.mutate((n) => {
			for (let i of n) if (e <= i.end + 1 && t >= i.start) {
				i.start = r.Milli.min(i.start, e), i.end = r.Milli.max(i.end, t);
				return;
			}
			n.push({
				start: e,
				end: t
			}), n.sort((e, t) => e.start - t.start);
		});
	}
	#P(e) {
		this.#t.mutate((t) => {
			for (; t.length > 0 && t[t.length - 1].start >= e;) t.pop();
			let n = t[t.length - 1];
			n && n.end > e && (n.end = e);
		});
	}
	#F(e) {
		this.#t.mutate((t) => {
			for (; t.length > 0;) {
				if (t[0].end >= e) {
					t[0].start = r.Milli.max(t[0].start, e);
					break;
				}
				t.shift();
			}
		});
	}
	reset() {
		this.#n?.reset(), this.#s = void 0, this.#c = void 0, this.#l.reset();
	}
	#I(e) {
		let t = e.frame?.timestamp;
		e.discontinuity !== this.#i.discontinuity && !this.sync.out.buffered.peek() && (t === void 0 ? e = {
			...e,
			discontinuity: this.#i.discontinuity
		} : this.#a !== void 0 && t > this.#a && (this.#i.carry(e.discontinuity), this.sync.missed(r.Milli.fromMicro(t - this.#a))));
		let n = this.#i.update(e);
		return t !== void 0 && (this.#a = t), n ? (this.#n?.reset(), this.#s = void 0, this.#c = void 0, this.#l.reset(), this.sync.reset(), !0) : !1;
	}
	close() {
		this.#h.close();
	}
	static supported = Sn;
};
async function Sn(e) {
	if (!c.containerSupported(e.container)) {
		let t = e.container.kind === "unknown" ? e.container.raw.kind : e.container.kind;
		return console.warn(`audio: ignoring rendition with unknown container: ${t}`), !1;
	}
	e.codec === "opus" && !d.Opus.supportsRate(e.sampleRate) && console.warn(`audio: opus advertised at ${e.sampleRate}Hz, which some browsers cannot decode`);
	let t;
	if (e.codec !== "opus") {
		if (e.description) t = d.Hex.toBytes(e.description);
		else if (e.container.kind === "cmaf") try {
			t = u.Cmaf.decodeInitSegment(_(e.container.init)).description;
		} catch (t) {
			return console.warn(`audio: malformed CMAF init segment for codec ${e.codec}`, t), !1;
		}
	}
	return (await AudioDecoder.isConfigSupported({
		...e,
		description: t
	})).supported ?? !1;
}
//#endregion
//#region src/audio/emitter.ts
var Cn = .001, wn = .2, Tn = class {
	source;
	in;
	#e = { enabled: new a(!1) };
	out = s(this.#e);
	#t = new i();
	#n = new a(void 0);
	constructor(e) {
		this.source = e.source, this.in = {
			volume: o(e?.volume ?? .5),
			muted: o(e?.muted ?? !1),
			paused: o(e?.paused ?? !1)
		}, this.#t.run((e) => {
			let t = !e.get(this.in.paused) && !e.get(this.in.muted);
			this.#e.enabled.set(t);
		}), this.#t.run((e) => {
			let t = e.get(this.source.out.root);
			if (!t) return;
			let n = new GainNode(t.context, { gain: e.get(this.in.volume) });
			t.connect(n), e.set(this.#n, n), e.run((e) => {
				e.get(this.#e.enabled) && (n.connect(t.context.destination), e.cleanup(() => n.disconnect()));
			});
		}), this.#t.run((e) => {
			let t = e.get(this.#n);
			if (!t) return;
			e.cleanup(() => t.gain.cancelScheduledValues(t.context.currentTime));
			let n = e.get(this.in.volume);
			n < Cn ? (t.gain.exponentialRampToValueAtTime(Cn, t.context.currentTime + wn), t.gain.setValueAtTime(0, t.context.currentTime + wn + .01)) : t.gain.exponentialRampToValueAtTime(n, t.context.currentTime + wn);
		});
	}
	close() {
		this.#t.close();
	}
}, En = class {
	in;
	#e = {
		catalog: new a(void 0),
		available: new a({}),
		track: new a(void 0),
		config: new a(void 0),
		jitter: new a(void 0)
	};
	out = s(this.#e);
	#t = new i();
	constructor(e) {
		this.in = {
			broadcast: o(e?.broadcast),
			target: o(e?.target),
			supported: o(e?.supported)
		}, this.#t.run(this.#n.bind(this)), this.#t.run(this.#r.bind(this)), this.#t.run(this.#i.bind(this));
	}
	#n(e) {
		let t = e.get(this.in.broadcast);
		if (!t) return;
		let n = e.get(t.out.catalog)?.audio;
		n && e.set(this.#e.catalog, n);
	}
	#r(e) {
		let t = e.get(this.#e.catalog)?.renditions ?? {}, n = e.get(this.in.supported);
		n && e.spawn(async () => {
			let r = {};
			for (let [i, a] of Object.entries(t)) {
				let t = await e.race(n(a));
				if (e.abort.aborted) return;
				t && (r[i] = a);
			}
			Object.keys(r).length === 0 && Object.keys(t).length > 0 && console.warn("no supported audio renditions found:", t), this.#e.available.set(r);
		});
	}
	#i(e) {
		let t = e.get(this.#e.available);
		if (Object.keys(t).length === 0) return;
		let n = e.get(this.in.target), r;
		if (n?.name && n.name in t) r = {
			track: n.name,
			config: t[n.name]
		};
		else if (r = this.#a(t), !r) return;
		e.set(this.#e.track, r.track), e.set(this.#e.config, r.config), e.set(this.#e.jitter, It(r.config));
	}
	#a(e) {
		let t = Object.entries(e);
		if (t.length !== 0) {
			for (let [e, n] of t) if (n.container.kind === "legacy") return {
				track: e,
				config: n
			};
			for (let [e, n] of t) if (n.container.kind === "loc") return {
				track: e,
				config: n
			};
			for (let [e, n] of t) if (n.container.kind === "cmaf") return {
				track: e,
				config: n
			};
		}
	}
	close() {
		this.#t.close();
	}
}, Dn = 48e3, On = 2;
function kn(e) {
	let t = "";
	for (let n = 0; n < e.length; n++) t += e[n].toString(16).padStart(2, "0");
	return t;
}
function An(e) {
	let t;
	try {
		t = e.initData ? _(e.initData) : void 0;
	} catch {
		t = void 0;
	}
	let n = t ? kn(t) : void 0;
	switch (e.packaging) {
		case "cmaf": return !e.initData || !t ? void 0 : {
			container: {
				kind: "cmaf",
				init: e.initData
			},
			description: void 0
		};
		case "loc": return {
			container: { kind: "loc" },
			description: n
		};
		case "legacy": return {
			container: { kind: "legacy" },
			description: n
		};
		default: return;
	}
}
function jn(e) {
	if (!(e <= 0)) return l(Math.ceil(e));
}
function Mn(e) {
	if (!e.codec) return;
	let t = An(e);
	if (!t) return;
	let { container: n, description: r } = t;
	return {
		codec: e.codec,
		container: n,
		description: r,
		codedWidth: e.width == null ? void 0 : l(e.width),
		codedHeight: e.height == null ? void 0 : l(e.height),
		framerate: e.framerate,
		bitrate: e.bitrate == null ? void 0 : l(e.bitrate),
		stalled: e.stalled,
		jitter: e.jitter == null ? void 0 : l(e.jitter),
		delay: e.delay == null ? void 0 : jn(e.delay)
	};
}
function Nn(e) {
	if (!e.codec) return;
	let t = (() => {
		if (!e.channelConfig) return On;
		let t = Number.parseInt(e.channelConfig, 10);
		return Number.isFinite(t) ? t : On;
	})(), n = An(e);
	if (!n) return;
	let { container: r, description: i } = n;
	return {
		codec: e.codec,
		container: r,
		description: i,
		sampleRate: l(e.samplerate ?? Dn),
		numberOfChannels: l(t),
		bitrate: e.bitrate == null ? void 0 : l(e.bitrate),
		jitter: e.jitter == null ? void 0 : l(e.jitter),
		delay: e.delay == null ? void 0 : jn(e.delay)
	};
}
function Pn(e) {
	let t = {}, n = {};
	for (let r of e.tracks) if (r.role === "video") {
		let e = Mn(r);
		e && (t[r.name] = e);
	} else if (r.role === "audio") {
		let e = Nn(r);
		e && (n[r.name] = e);
	}
	let r = {};
	return Object.keys(t).length > 0 && (r.video = { renditions: t }), Object.keys(n).length > 0 && (r.audio = { renditions: n }), r;
}
//#endregion
//#region src/broadcast.ts
var Fn = 5e3;
function K(e, t) {
	return Object.fromEntries(Object.entries(e).filter(([, e]) => t(e.broadcast)));
}
function In(e, t) {
	return {
		...e,
		video: e.video ? {
			...e.video,
			renditions: K(e.video.renditions, t)
		} : void 0,
		audio: e.audio ? {
			...e.audio,
			renditions: K(e.audio.renditions, t)
		} : void 0,
		text: e.text ? {
			...e.text,
			renditions: K(e.text.renditions, t)
		} : void 0,
		json: e.json ? {
			...e.json,
			tracks: K(e.json.tracks, t)
		} : void 0,
		binary: e.binary ? {
			...e.binary,
			tracks: K(e.binary.tracks, t)
		} : void 0
	};
}
var Ln = [
	...c.FORMATS,
	"hangz",
	"manual"
], Rn = class {
	in;
	#e = {
		status: new a("offline"),
		active: new a(void 0),
		catalog: new a(void 0)
	};
	out = s(this.#e);
	#t = new a(void 0);
	#n = new a(!1);
	#r = new a(void 0);
	#i = new x();
	#a;
	#o;
	constructor(e) {
		if (e && "reload" in e) throw Error("Watch.Broadcast: `reload` was renamed to `announced`");
		this.#o = new i(), this.in = {
			origin: o(e?.origin),
			name: o(e?.name ?? n.empty()),
			enabled: o(e?.enabled ?? !0),
			announced: o(e?.announced ?? !0),
			catalogFormat: o(e?.catalogFormat),
			catalog: o(e?.catalog)
		}, this.#o.run(this.#s.bind(this)), this.#o.run(this.#d.bind(this)), this.#o.run(this.#f.bind(this)), this.#o.run(this.#c.bind(this));
	}
	#s(t) {
		if (this.#t.set(void 0), !t.get(this.#n) || !t.get(this.in.announced)) return;
		let n = t.get(this.in.origin);
		if (!n) return;
		let r = n.announced();
		t.cleanup(() => r.close()), this.#t.set(/* @__PURE__ */ new Set()), t.spawn(async () => {
			for (;;) {
				let n = await t.race(r.next());
				if (!n) break;
				this.#t.mutate((t) => {
					t && (e.isActive(n.kind) ? t.add(n.prefix) : t.delete(n.prefix));
				});
			}
		});
	}
	#c(e) {
		let t = e.get(this.#r);
		e.set(this.#e.catalog, t ? In(t, (t) => this.#m(e, t) !== void 0) : void 0);
	}
	#l(e, t) {
		this.#n.set(!0);
		let r = e.get(this.#t);
		if (!r) return !1;
		if (r.has(t)) return !0;
		for (let e of r) if (n.hasPrefix(e, t)) return !0;
		return !1;
	}
	#u(e, t, n) {
		let r = t.request(n);
		return e.cleanup(() => r.close()), e.get(r.active);
	}
	#d(e) {
		if (!e.get(this.in.enabled)) return;
		let t = e.get(this.in.origin);
		if (!t) return;
		let n = e.get(this.in.name);
		if (!e.get(this.in.announced)) {
			e.set(this.#e.active, this.#u(e, t, n), void 0);
			return;
		}
		let r = t.request(n, { announced: !0 });
		e.cleanup(() => r.close()), e.run((e) => {
			e.set(this.#e.active, e.get(r.active), void 0);
		});
	}
	#f(e) {
		if (e.get(this.#i.count), !e.get(this.in.enabled)) {
			this.#p();
			return;
		}
		let n = e.get(this.in.catalogFormat), r = e.get(this.in.name), i = n ?? c.detectFormat(r) ?? c.DEFAULT_FORMAT;
		if (i === "manual") {
			let t = e.get(this.in.catalog), n;
			try {
				n = t && c.checkResolvable(c.checkRenditions(t), r);
			} catch (e) {
				console.error("rejecting catalog", r, e);
			}
			this.#r.set(n, !0), e.cleanup(() => this.#r.set(void 0, !0)), this.#e.status.set(n ? "live" : "loading");
			return;
		}
		let a = e.get(this.out.active);
		if (!a || e.get(a.closed) !== void 0) {
			this.#r.peek() !== void 0 && this.#a === r ? e.timer(() => this.#p(), Fn) : this.#p();
			return;
		}
		this.#e.status.set("loading");
		let o = i === "hang" ? c.TRACK : i === "hangz" ? c.TRACK_COMPRESSED : "catalog", s = a.track(o).subscribe({ priority: c.PRIORITY.catalog });
		e.cleanup(() => s.close());
		let l;
		if (i === "hang" || i === "hangz") {
			let e = new f.Snapshot.Consumer({
				track: s,
				schema: c.RootSchema,
				compression: i === "hangz" ? "deflate" : "none"
			});
			l = () => e.next();
		} else {
			let e = s.ordered();
			l = async () => {
				let t = await p.fetch(e);
				return t ? Pn(t) : void 0;
			};
		}
		e.spawn(async () => {
			try {
				for (;;) {
					let t = await e.race(l());
					if (!t) break;
					console.debug("received catalog", i, this.in.name.peek(), t), this.#r.set(c.checkResolvable(c.checkRenditions(t), r), !0), this.#a = r, this.#e.status.set("live"), this.#i.ok();
				}
			} catch (e) {
				e instanceof t.Stream ? console.debug("catalog subscription ended", this.in.name.peek(), e) : console.error("error fetching catalog", this.in.name.peek(), e);
			} finally {
				this.in.name.peek() !== r && this.#p(), this.#i.schedule(e, "catalog");
			}
		});
	}
	#p() {
		this.#a = void 0, this.#r.set(void 0), this.#e.status.set("offline");
	}
	#m(e, t) {
		if (!t) return { local: !0 };
		let r = e.get(this.in.name), i = n.tryResolve(r, t);
		if (i === void 0) {
			console.warn("ignoring rendition: broadcast reference escapes the root", r, t);
			return;
		}
		if (i === r) return { local: !0 };
		let a = e.get(this.in.origin);
		if (!a || !(e.get(this.in.announced) && e.get(a.discovery) !== !1 && !this.#l(e, i))) return {
			local: !1,
			path: i
		};
	}
	relativeBroadcast(e, t) {
		let n = this.#m(e, t);
		if (!n) return;
		if (n.local) return e.get(this.out.active);
		if (!e.get(this.in.enabled)) return;
		let r = e.get(this.in.origin);
		if (r) return this.#u(e, r, n.path);
	}
	close() {
		this.#o.close();
	}
}, zn = ":where([part=captions]){--overlay-padding:1%;--cue-color:white;--cue-bg-color:#000c;--cue-font-size:calc(var(--overlay-height) / 100 * 5);--cue-line-height:calc(var(--cue-font-size) * 1.2);--cue-padding-x:calc(var(--cue-font-size) * .6);--cue-padding-y:calc(var(--cue-font-size) * .4);z-index:1;contain:content;margin:var(--overlay-padding);font-size:var(--cue-font-size);box-sizing:border-box;pointer-events:none;user-select:none;word-spacing:normal;word-break:break-word;font-family:sans-serif;position:absolute;inset:0}:where([part=captions]>[part=cue-display]){contain:content;top:var(--cue-top);left:var(--cue-left);right:var(--cue-right);bottom:var(--cue-bottom);width:var(--cue-width,auto);height:var(--cue-height,auto);box-sizing:border-box;transform:var(--cue-transform);text-align:var(--cue-text-align);writing-mode:var(--cue-writing-mode,unset);white-space:pre-line;direction:ltr;unicode-bidi:plaintext;min-width:min-content;min-height:min-content;position:absolute;overflow:visible}:where([data-dir=rtl] [part=cue-display]){direction:rtl}:where([part=captions] [part=cue]){padding:var(--cue-padding-y) var(--cue-padding-x);line-height:var(--cue-line-height);background-color:var(--cue-bg-color);box-sizing:border-box;color:var(--cue-color);box-shadow:var(--cue-box-shadow);white-space:var(--cue-white-space,pre-wrap);outline:var(--cue-outline);text-shadow:var(--cue-text-shadow);display:inline-block}:where([part=captions] [part=cue-display][data-vertical] [part=cue]){padding:var(--cue-padding-x) var(--cue-padding-y)}\n:where([part=captions] [part=region]){width:var(--region-width);height:var(--region-height);min-height:0;max-height:var(--region-height);writing-mode:horizontal-tb;top:calc(var(--region-top,var(--overlay-height) * var(--region-viewport-anchor-y) / 100 - var(--region-height) * var(--region-anchor-y) / 100));left:var(--region-left,calc(calc(var(--region-viewport-anchor-x) * 1%) - calc(var(--region-width) * var(--region-anchor-x) / 100)));right:var(--region-right);bottom:var(--region-bottom);overflow-wrap:break-word;box-sizing:border-box;flex-flow:column;justify-content:flex-start;display:inline-flex;position:absolute;overflow:hidden}:where([part=captions] [part=region][data-scroll=up]){justify-content:end}:where([part=captions] [part=region][data-active][data-scroll=up]){transition:top .433s}:where([part=captions] [part=region]>[part=cue-display]){width:auto;left:var(--cue-offset);height:var(--cue-height,auto);text-align:var(--cue-text-align);unicode-bidi:plaintext;margin-top:1px;position:relative}:where([part=captions] [part=region] [part=cue]){padding:calc(var(--cue-padding-y) / 2) var(--cue-padding-x);border-radius:0;position:relative}", Bn = r.Milli(3e4), Vn = r.Milli(3e4), Hn = r.Milli(1e3);
function Un(e) {
	return e.replaceAll("&", "&amp;amp;").replaceAll("<", "&amp;lt;").replaceAll(">", "&amp;gt;").replaceAll("\"", "&amp;quot;");
}
function Wn(e, t) {
	let n = e.length;
	for (; n > 0 && e[n - 1].startTime > t.startTime;) n--;
	e.splice(n, 0, t);
}
function Gn(e, t) {
	let { cues: n, clears: r } = e, i = 0;
	for (let e of r) e >= t && (r[i++] = e);
	r.length = i;
	let a = 0;
	for (let e of n) e.endTime >= t && (n[a++] = e);
	return a !== n.length && (n.length = a, !0);
}
function Kn(e, t) {
	let { cues: n, clears: r } = e, i = n.indexOf(t), a = i > 0 ? n[i - 1] : void 0;
	a && a.endTime > t.startTime && (a.endTime = t.startTime);
	let o = n[i + 1];
	o && t.endTime > o.startTime && (t.endTime = o.startTime);
	let s = r.find((e) => e > t.startTime);
	s !== void 0 && t.endTime > s && (t.endTime = s);
}
function qn(e, t) {
	let { cues: n, clears: r } = e, i = r.length;
	for (; i > 0 && r[i - 1] > t;) i--;
	r[i] !== t && r.splice(i, 0, t);
	for (let e = n.length - 1; e >= 0; e--) {
		let r = n[e];
		if (!(r.startTime > t)) {
			r.endTime > t && (r.endTime = t);
			return;
		}
	}
}
var Jn = class {
	source;
	sync;
	in;
	#e = new i();
	#t = !1;
	constructor(e) {
		this.source = e.source, this.sync = e.sync, this.in = {
			container: o(e?.container),
			enabled: o(e?.enabled ?? !0)
		}, this.#e.run(this.#n.bind(this));
	}
	#n(e) {
		let n = e.getAll([
			this.in.enabled,
			this.in.container,
			this.source.out.track,
			this.source.out.config,
			this.source.in.broadcast
		]);
		if (!n) return;
		let [r, i, a, o, s] = n, l = s.relativeBroadcast(e, o.broadcast);
		if (!l) return;
		this.#t = !1;
		let d;
		if (o.container.kind === "legacy") d = new u.Legacy.Format("data");
		else if (o.container.kind === "loc") d = new u.Loc.Format();
		else {
			console.warn(`captions: unsupported container "${o.container.kind}" for track ${a}`);
			return;
		}
		let f = document.createElement("style");
		f.textContent = zn, i.appendChild(f), e.cleanup(() => f.remove());
		let p = document.createElement("div");
		p.style.position = "absolute", p.style.inset = "0", p.style.pointerEvents = "none", i.appendChild(p), e.cleanup(() => p.remove());
		let h = new m(p);
		e.cleanup(() => h.destroy());
		let g = v(e, {
			broadcast: l,
			track: a,
			priority: c.PRIORITY.text,
			maxAge: this.sync.out.maxAge
		});
		if (!g) return;
		let _ = {
			cues: [],
			regions: /* @__PURE__ */ new Map(),
			clears: []
		}, y = () => h.changeTrack({
			cues: [..._.cues],
			regions: [..._.regions.values()]
		}), b = () => {
			let t = this.sync.now();
			t !== void 0 && (h.currentTime = t / 1e3, Gn(_, (t - Bn) / 1e3) && y()), e.animate(b);
		};
		e.animate(b), e.spawn(async () => {
			for (;;) {
				let n = await g.recvGroup().catch((e) => {
					if (!(e instanceof t.Stream)) throw e;
					console.debug("captions subscription ended", e);
				});
				if (!n) break;
				e.spawn(async () => {
					try {
						for (;;) {
							let e = await n.readFrame();
							if (!e) break;
							for (let t of d.decode(e.payload)) await this.#r(o.format, t, _);
						}
					} catch (e) {
						if (!(e instanceof t.Stream)) throw e;
					} finally {
						n.close();
					}
					y();
				});
			}
		});
	}
	async #r(e, t, n) {
		let r = new TextDecoder().decode(t.payload), i = t.timestamp / 1e6;
		if (e === "utf8") {
			if (r.length === 0) {
				qn(n, i);
				return;
			}
			let e = new h(i, i + Vn / 1e3, Un(r));
			Wn(n.cues, e), Kn(n, e);
			return;
		}
		if (r.length === 0) return;
		let a;
		try {
			a = await g(r, { type: "vtt" });
		} catch (e) {
			console.warn("captions: failed to parse VTT cue", e);
			return;
		}
		let o = a.cues.at(0);
		!this.#t && o && Math.abs(o.startTime - i) > Hn / 1e3 && (this.#t = !0, console.warn(`captions: cue timing is ${(o.startTime - i).toFixed(3)}s off its frame timestamp; the payload must carry absolute times on the media clock`));
		for (let e of a.regions) n.regions.set(e.id, e);
		for (let e of a.cues) e.text = Un(e.text), Wn(n.cues, e);
	}
	close() {
		this.#e.close();
	}
}, Yn = /* @__PURE__ */ new Set(["vtt", "utf8"]);
function Xn(e) {
	return Yn.has(e.format);
}
var Zn = class {
	in;
	#e = {
		catalog: new a(void 0),
		available: new a({}),
		track: new a(void 0),
		config: new a(void 0)
	};
	out = s(this.#e);
	#t = new i();
	constructor(e) {
		this.in = {
			broadcast: o(e?.broadcast),
			target: o(e?.target)
		}, this.#t.run(this.#n.bind(this)), this.#t.run(this.#r.bind(this));
	}
	#n(e) {
		let t = e.get(this.in.broadcast), n = t ? e.get(t.out.catalog)?.text : void 0;
		e.set(this.#e.catalog, n), this.#e.available.set(n?.renditions ?? {});
	}
	#r(e) {
		let t = e.get(this.#e.available), n = e.get(this.in.target), r = n ? t[n] : void 0;
		if (!n || !r) {
			e.set(this.#e.track, void 0), e.set(this.#e.config, void 0);
			return;
		}
		Xn(r) || console.warn(`captions: unsupported format ${JSON.stringify(r.format)} for track ${n}`), e.set(this.#e.track, n), e.set(this.#e.config, r);
	}
	close() {
		this.#t.close();
	}
}, Qn = Symbol("supportCacheKey"), $n = 221184e3;
function q(e) {
	return {
		broadcast: e.broadcast,
		decoder: {
			codec: e.codec,
			container: e.container,
			description: e.description,
			displayAspectWidth: e.displayAspectWidth,
			displayAspectHeight: e.displayAspectHeight,
			optimizeForLatency: e.optimizeForLatency ?? er(e)
		}
	};
}
function er(e) {
	return !e.codedWidth || !e.codedHeight || e.codedWidth * e.codedHeight * (e.framerate ?? 60) <= $n;
}
function tr(e) {
	return JSON.stringify(q(e).decoder);
}
//#endregion
//#region src/video/element-decoder.ts
var J = 1e6, nr = /* @__PURE__ */ new WeakMap(), Y = 2;
function rr(e) {
	return e.format === "I420" && e.codedWidth === Y && e.codedHeight === Y;
}
var ir = 10 * J, ar = 50, or = 1, sr = .75, cr = 1.25, lr = 6, ur = 500, dr = 5, fr = 100, pr = .5, mr = 2, hr = 5e3, gr = .2, _r = .1, vr = 1e3, yr = 2;
function br(e) {
	return `video/mp4; codecs="${e}"`;
}
function X(e, t) {
	for (let n = 0; n < e.length; n++) if (e.start(n) - .001 <= t && t <= e.end(n)) return n;
	return -1;
}
var Z = class {
	state = "unconfigured";
	decodeQueueSize = 0;
	#e;
	#t;
	#n;
	#r;
	#i;
	#a;
	#o = new AbortController();
	#s = [];
	#c;
	#l = 0;
	#u = "";
	#d = !1;
	#f = !0;
	#p;
	#m = J / 60;
	#h = [];
	#g = 0;
	#_ = !1;
	#v = -Infinity;
	#y = -Infinity;
	#b = 0;
	#x = 0;
	#S = [];
	#C = -Infinity;
	#w = !1;
	#T;
	#E;
	constructor(e, t) {
		this.#t = e.output, this.#n = e.error, this.#e = t, this.#c = setInterval(() => this.#I(), ar);
		let n = t.element;
		n.muted = !0, n.playsInline = !0, n.disableRemotePlayback = !0;
	}
	static supported(e) {
		return typeof MediaSource > "u" || typeof document > "u" || e.container.kind !== "cmaf" ? !1 : MediaSource.isTypeSupported(br(e.codec));
	}
	static release(e) {
		e.pause(), e.removeAttribute("src"), e.load();
	}
	configure(e) {
		this.state !== "closed" && (this.#u = e.codec, this.state = "configured", this.#r || this.#D());
	}
	#D() {
		this.#o.abort(), this.#o = new AbortController();
		let e = this.#o.signal, t = this.#e.element, n = new MediaSource();
		this.#r = n, this.#i = void 0, n.addEventListener("sourceopen", () => {
			if (!(n !== this.#r || this.#i)) try {
				let t = n.addSourceBuffer(br(this.#u));
				t.addEventListener("updateend", () => this.#k(), { signal: e }), t.addEventListener("error", () => this.#L("source buffer error"), { signal: e }), this.#i = t, this.#k();
			} catch (e) {
				this.#L(e);
			}
		}, { signal: e }), t.addEventListener("error", () => this.#L(t.error?.message ?? "media error"), { signal: e }), this.#a && URL.revokeObjectURL(this.#a), this.#a = URL.createObjectURL(n), t.src = this.#a;
	}
	decode(e) {
		if (this.state !== "configured") return;
		this.#O(nr.get(e), e.type === "key", e.timestamp, e.duration);
		let t = this.#g, n = e.timestamp;
		queueMicrotask(() => {
			if (this.state !== "configured" || t !== this.#g) return;
			let e = this.#e.size();
			this.#t(new VideoFrame(Uint8Array.of(16, 16, 16, 16, 128, 128), {
				format: "I420",
				codedWidth: Y,
				codedHeight: Y,
				timestamp: n,
				displayWidth: e?.width ?? 2,
				displayHeight: e?.height ?? 2
			}));
		});
	}
	#O(e, t, n, r) {
		if (!(this.#f && !t)) {
			if (this.#p === void 0 || n < this.#p) {
				if (this.#p !== void 0 && this.#M(), !t) return;
				this.#p = n - ir, this.#d = !1;
			}
			if (this.#f = !1, r && (this.#m = r), t) {
				let e = (n - this.#p) / J;
				this.#h.push(e), this.#w && (this.#w = !1, this.#T = e);
			}
			e && (this.#d || (this.#d = !0, this.#s.push({ offset: -this.#p / J }, { append: this.#e.init })), this.#s.push({ append: e }), this.#k());
		}
	}
	#k() {
		let e = this.#i;
		if (!e || e.updating || this.#r?.readyState !== "open") return;
		let t = this.#s.shift();
		if (t) try {
			if ("offset" in t) {
				e.timestampOffset = t.offset, this.#k();
				return;
			}
			if ("remove" in t) {
				let [n, r] = t.remove;
				r > n && e.remove(n, r), e.updating || this.#k();
				return;
			}
			let n = [t.append];
			for (let e = this.#s[0]; e && "append" in e; e = this.#s[0]) n.push(e.append), this.#s.shift();
			let r = n[0];
			if (n.length > 1) {
				r = new Uint8Array(n.reduce((e, t) => e + t.length, 0));
				let e = 0;
				for (let t of n) r.set(t, e), e += t.length;
			}
			try {
				e.appendBuffer(r);
			} catch (e) {
				if (e.name !== "QuotaExceededError") throw e;
				let t = this.#A(yr);
				if (t === void 0) throw e;
				this.#s.unshift({ remove: [0, t] }, { append: r }), this.#k();
			}
		} catch (e) {
			this.#L(e);
		}
	}
	#A(e) {
		let t = this.#e.element.currentTime - e, n;
		for (let e of this.#h) {
			if (e > t) break;
			n = e;
		}
		if (n === void 0) return;
		let r = n;
		return this.#h = this.#h.filter((e) => e >= r), n;
	}
	#j(e) {
		let t = this.#h[0] ?? e;
		for (let n of this.#h) {
			if (n > e) break;
			t = n;
		}
		return t;
	}
	#M() {
		this.#s = [], this.#h = [], this.#d = !1, this.#f = !0, this.#w = !1, this.#T = void 0, this.#E = void 0, this.#x = 0, this.#S = [];
		let e = this.#i;
		if (!(!e || this.#r?.readyState !== "open")) {
			try {
				e.abort();
			} catch {}
			this.#s.push({ remove: [0, Infinity] }), this.#k();
		}
	}
	reset() {
		this.state !== "closed" && (this.#g++, this.#M(), this.state = "unconfigured");
	}
	#N() {
		let e = this.#e.element, t = e.getVideoPlaybackQuality(), n = t.totalVideoFrames - t.droppedVideoFrames, r = Math.min(60, J / this.#m * e.playbackRate), i = !e.paused && !e.seeking && this.#E === void 0;
		return this.#x = i && n - this.#b < r * pr ? this.#x + 1 : 0, this.#b = n, this.#x === 0 && (this.#S = []), this.#x < mr || performance.now() - this.#C < hr ? !1 : (this.#x = 0, this.#C = performance.now(), !0);
	}
	#P() {
		let e = this.#S.sort((e, t) => e - t);
		return this.#S = [], e.length > 0 && e[e.length >> 1] < gr;
	}
	#F(e, t = !1) {
		let n = performance.now();
		!t && n - this.#v < ur || (this.#v = n, this.#e.element.currentTime = e);
	}
	#I() {
		if (this.state === "closed") return;
		this.#k();
		let e = this.#e.element, t = this.#e.sync.now(), n = e.buffered;
		if (t === void 0 || this.#p === void 0 || n.length === 0) return;
		if (++this.#l % fr === 0) {
			let e = this.#A(dr);
			e !== void 0 && e > n.start(0) && (this.#s.push({ remove: [0, e] }), this.#k());
		}
		this.#l % (1e3 / ar) == 0 && this.#N() && (this.#w = !0, this.#e.lagged(this.#P()));
		let r = (t * 1e3 - this.#p) / J;
		this.#T !== void 0 && X(n, this.#T) >= 0 && (this.#E = this.#T, this.#T = void 0, this.#S = [], this.#F(this.#E, !0));
		let i = e.currentTime, a = this.#E ?? n.start(0);
		if (r < a) {
			e.paused || e.pause(), Math.abs(i - a) > .001 && !e.seeking && this.#F(a, !0), this.#y = performance.now();
			return;
		}
		this.#E = void 0;
		let o;
		if (X(n, r) >= 0) o = r;
		else for (let e = 0; e < n.length && o === void 0; e++) n.start(e) > r && (o = n.start(e));
		let s = X(n, i), c = r - i;
		!e.seeking && s >= 0 && performance.now() - Math.max(this.#v, this.#y) > vr && (this.#S.push(n.end(s) - i < _r ? 0 : c), this.#S.length > mr * 1e3 / ar && this.#S.shift());
		let l = this.#e.sync.clockRate;
		c > or || s < 0 && o !== void 0 && o - this.#j(o) > or ? (this.#T === void 0 && (this.#w = !0), s < 0 && !e.seeking && this.#F(n.start(0))) : s < 0 || c < -1 ? o !== void 0 && !e.seeking && this.#F(o) : o !== void 0 && n.end(s) - i < .05 && X(n, o) !== s ? this.#F(o) : l = Math.min(cr, Math.max(sr, l + Math.min(c, lr * this.#m / J))), Math.abs(l - e.playbackRate) > .004 && (e.playbackRate = l), e.paused && e.play().catch(() => {});
	}
	quality() {
		let e = this.#e.element.getVideoPlaybackQuality();
		return {
			shown: e.totalVideoFrames - e.droppedVideoFrames,
			dropped: e.droppedVideoFrames
		};
	}
	#L(e) {
		if (this.state !== "closed") {
			if (!this.#_) {
				console.warn("moq-watch: rebuilding the media source", e), this.#_ = !0, this.#s = [], this.#h = [], this.#d = !1, this.#f = !0, this.#w = !1, this.#T = void 0, this.#E = void 0, this.#x = 0, this.#S = [], this.#D();
				return;
			}
			this.#e.failed(), this.close(), this.#n(new DOMException(`media source failed: ${String(e)}`, "EncodingError"));
		}
	}
	close() {
		this.state !== "closed" && (this.state = "closed", this.#g++, clearInterval(this.#c), this.#o.abort(), this.#s = [], this.#e.element.pause(), this.#a && URL.revokeObjectURL(this.#a));
	}
}, xr = r.Milli(100);
function Sr(e) {
	let t;
	return e.jitter === void 0 ? e.framerate && (t = r.Milli(Math.ceil(1e3 / e.framerate))) : t = r.Milli(e.jitter), e.delay === void 0 ? t : r.Milli.add(r.Milli(e.delay), t ?? r.Milli.zero);
}
function Cr(e) {
	return e.active === void 0 || r.Milli.add(e.playhead, xr) >= e.active;
}
function wr(e) {
	return e.active === void 0 ? e.pending : e.pending === void 0 ? e.active : r.Milli.max(e.active, e.pending);
}
//#endregion
//#region src/video/presentation.ts
function Tr(e = 0) {
	let t = (e % 360 + 360) % 360;
	return Math.round(t / 90) % 4 * 90;
}
function Er(e, t = 0) {
	let n = Tr(t);
	return n === 90 || n === 270 ? {
		width: e.height,
		height: e.width
	} : {
		width: e.width,
		height: e.height
	};
}
function Q(e) {
	return Object.is(e, -0) ? 0 : e;
}
function Dr(e, t) {
	let [n, r, i, a, o, s] = e;
	return [
		Q(-n),
		Q(r),
		Q(-i),
		Q(a),
		Q(t - o),
		Q(s)
	];
}
function Or(e, t) {
	let n = Tr(t?.rotation), r = Er(e, n), i;
	switch (n) {
		case 90:
			i = [
				0,
				1,
				-1,
				0,
				e.width,
				0
			];
			break;
		case 180:
			i = [
				-1,
				0,
				0,
				-1,
				e.width,
				e.height
			];
			break;
		case 270:
			i = [
				0,
				-1,
				1,
				0,
				0,
				e.height
			];
			break;
		default: i = [
			1,
			0,
			0,
			1,
			0,
			0
		];
	}
	return t?.flip && (i = Dr(i, e.width)), {
		matrix: i,
		source: r
	};
}
//#endregion
//#region src/video/decoder.ts
var kr = r.Milli(350), Ar = r.Milli(1050), jr = r.Milli(50), Mr = 3e4, Nr = 48e4, Pr = 6e4, Fr = r.Milli(150), Ir = r.Milli(500), Lr = r.Milli(3e3), Rr = r.Milli(1e3), zr = r.Milli(1e3), Br = r.Milli(150), Vr = r.Milli(1e3), Hr = r.Milli(3e4), Ur = r.Milli(50), Wr = r.Milli(100), Gr = r.Milli(1e3), Kr = r.Milli(3e3), qr = r.Milli(50), Jr = class {
	in;
	source;
	sync;
	#e = {
		frame: new a(void 0),
		timestamp: new a(void 0),
		display: new a(void 0),
		stalled: new a(!1),
		stats: new a(void 0),
		lagged: new a(0),
		dropped: new a({
			late: 0,
			behind: 0,
			drift: 0,
			skipped: 0
		}),
		decoding: new a(0),
		held: new a(0),
		jitter: new a(void 0),
		buffered: new a([]),
		element: new a(void 0)
	};
	out = s(this.#e);
	#t = new a(!1);
	#n = !1;
	#r = new a(r.Milli.zero);
	#i = new a(0);
	#a = Mr;
	#o = r.Milli.zero;
	#s = -Infinity;
	#c;
	#l = 0;
	#u = new a(void 0);
	#d = new a(void 0);
	#f;
	#p = new i();
	#m() {
		this.#e.frame.update((e) => {
			e?.close();
		}), this.#e.timestamp.set(void 0);
	}
	constructor(e) {
		this.in = { enabled: o(e?.enabled ?? !0) }, this.source = e.source, this.sync = e.sync, this.#p.cleanup(this.sync.register(this.out.jitter)), this.#f = this.#p.computed((e) => {
			let t = e.get(this.source.out.track), n = e.get(this.source.out.config);
			if (t !== void 0 && n !== void 0) return e.get(this.source.out.available)[t] === n ? {
				track: t,
				identity: q(n)
			} : this.#f?.peek();
		}), this.#p.run(this.#g.bind(this)), this.#p.run(this.#_.bind(this)), this.#p.run(this.#v.bind(this)), this.#p.run(this.#y.bind(this)), this.#p.run(this.#b.bind(this)), this.#p.run(this.#x.bind(this));
	}
	preferElement() {
		if (this.#n) return !1;
		let e = this.source.out.config.peek();
		return !e || !Z.supported(e) ? !1 : (this.#t.set(!0), !0);
	}
	#h(e) {
		let t = ++this.#l, n = () => {
			t === this.#l && this.#c !== e && (this.#c?.releaseElement(), this.#c = e, this.#e.element.set(e?.element));
		}, r = e?.element;
		!r || r.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA ? n() : r.addEventListener("loadeddata", n, { once: !0 });
	}
	#g(e) {
		let t = (t, n) => {
			if (t === void 0 || n === void 0) return;
			let r = e.get(n)?.video?.renditions?.[t];
			return r && Sr(r);
		}, n = e.get(this.#u), i = t(n?.track, n?.catalog), a = e.get(this.#d), o = wr({
			active: i,
			pending: t(a?.track, a?.catalog)
		}), s = e.get(this.#t) ? e.get(this.#r) : r.Milli.zero;
		e.set(this.#e.jitter, s > 0 ? r.Milli.add(o ?? r.Milli.zero, s) : o);
	}
	#_(e) {
		!e.get(this.#t) || !e.get(this.in.enabled) || (e.get(this.#i), !(e.get(this.#r) <= this.#o) && e.timer(() => {
			this.#s = performance.now(), this.#r.update((e) => r.Milli.max(this.#o, r.Milli.sub(e, jr)));
		}, this.#a));
	}
	#v(e) {
		let t = e.get(this.#t), n = e.getAll([
			this.in.enabled,
			this.source.in.broadcast,
			this.#f
		]);
		if (!n) {
			this.#u.set(void 0);
			return;
		}
		let [i, a, { track: o, identity: s }] = n, c = a.relativeBroadcast(e, s.broadcast);
		if (!c) {
			this.#u.set(void 0), this.#m(), this.#h(void 0), this.#e.buffered.set([]);
			return;
		}
		let l = this.source.out.catalog.peek(), u = t && !l?.rotation && !l?.flip && Z.supported(s.decoder) && typeof document < "u" ? document.createElement("video") : void 0, d = new Yr({
			sync: this.sync,
			broadcast: c,
			track: o,
			config: s.decoder,
			stats: this.#e.stats,
			lagged: this.#e.lagged,
			dropped: this.#e.dropped,
			catalog: a.out.catalog,
			element: u,
			elementFailed: () => {
				this.#n = !0, this.#t.set(!1);
			},
			elementLagged: (e) => {
				this.#i.update((e) => e + 1), e && (performance.now() - this.#s < Pr && (this.#a = Math.min(Nr, this.#a * 2), this.#o = r.Milli.min(Ar, r.Milli.add(this.#r.peek(), Fr))), this.#r.update((e) => r.Milli.min(Ar, r.Milli.add(e, kr))));
			}
		});
		e.set(this.#d, {
			track: o,
			catalog: a.out.catalog
		}), e.cleanup(() => d?.close()), e.interval(() => {
			d && this.#u.peek() && d.skipBacklog();
		}, Lr), e.run((e) => {
			if (!d) return;
			let t = e.get(this.#u);
			if (t && !e.get(this.#e.stalled)) {
				let n = e.get(d.timestamp);
				if (n === void 0 || !Cr({
					playhead: n,
					active: e.get(t.timestamp)
				})) return;
			}
			this.#u.set(d), this.#d.set(void 0), d = void 0, e.close();
		});
	}
	#y(e) {
		let t = e.get(this.#u);
		if (!t) {
			this.#e.buffered.set([]), this.#e.decoding.set(0), this.#e.held.set(0);
			return;
		}
		e.cleanup(() => t.close()), t.element && (t.keepElement = !0, this.#h(t)), e.run((e) => {
			let n = e.get(t.frame);
			n && (t.element || this.#h(void 0), this.#e.timestamp.set(r.Milli.fromMicro(n.timestamp)), this.#e.frame.update((e) => (e?.close(), n.clone())));
		}), e.proxy(this.#e.buffered, t.buffered), e.proxy(this.#e.decoding, t.decoding), e.proxy(this.#e.held, t.held);
	}
	#b(e) {
		let t = e.get(this.source.out.catalog);
		if (!t) return;
		let n = t.display;
		if (n) {
			e.set(this.#e.display, {
				width: n.width,
				height: n.height
			});
			return;
		}
		let r = e.get(this.#e.frame);
		r && e.set(this.#e.display, Er({
			width: r.displayWidth,
			height: r.displayHeight
		}, t.rotation));
	}
	#x(e) {
		if (e.get(this.in.enabled)) {
			if (!e.get(this.#e.frame)) {
				this.#e.stalled.set(!0);
				return;
			}
			this.#e.stalled.set(!1), e.timer(() => {
				this.#e.stalled.set(!0);
			}, Ir);
		}
	}
	close() {
		this.#m(), this.#p.close(), this.#l++, this.#c?.releaseElement(), this.#c = void 0, this.#e.element.set(void 0);
	}
	static supported = Xr;
}, Yr = class {
	sync;
	broadcast;
	track;
	config;
	catalog;
	stats;
	lagged;
	dropped;
	element;
	keepElement = !1;
	#e;
	#t;
	timestamp = new a(void 0);
	frame = new a(void 0);
	decoding = new a(0);
	held = new a(0);
	#n = [];
	#r;
	#i = /* @__PURE__ */ new Map();
	#a;
	#o = [];
	#s = Wr;
	buffered = new a([]);
	#c = new a([]);
	#l = 0;
	#u = 0;
	#d = /* @__PURE__ */ new Map();
	#f;
	#p;
	#m;
	#h = new x();
	#g;
	#_;
	#v;
	#y = -Infinity;
	#b = !1;
	#x;
	#S = new i();
	constructor(e) {
		this.sync = e.sync, this.broadcast = e.broadcast, this.track = e.track, this.config = e.config, this.catalog = e.catalog, this.stats = e.stats, this.lagged = e.lagged, this.dropped = e.dropped, this.element = e.element, this.#e = e.elementFailed, this.#t = e.elementLagged, this.#S.run(this.#C.bind(this));
	}
	#C(e) {
		e.get(this.#h.count), this.#f = void 0, this.#p = void 0, this.#g = void 0, this.#_ = void 0, this.#v = void 0, this.#b = !1, this.#x = void 0, this.sync.settle();
		let t = v(e, {
			broadcast: this.broadcast,
			track: this.track,
			priority: c.PRIORITY.video,
			maxAge: this.sync.out.backlog
		});
		if (!t) return;
		let n = {
			output: async (t) => {
				try {
					this.decoding.update((e) => Math.max(0, e - 1));
					let n = this.#i.get(t.timestamp);
					n !== void 0 && (this.#i.delete(t.timestamp), this.#M(n));
					let i = this.#d.get(t.timestamp) ?? this.#l;
					if (this.#d.delete(t.timestamp), i !== this.#l) {
						this.#N("skipped");
						return;
					}
					let a = r.Milli.fromMicro(t.timestamp);
					if (a < (this.timestamp.peek() ?? 0)) {
						this.#N("late");
						return;
					}
					if (this.sync.out.reference.peek() === void 0) return;
					if (this.#P(a)) {
						this.#N("behind"), this.lagged.update((e) => e + 1), this.skipBacklog();
						return;
					}
					this.#x = r.Milli.max(this.#x ?? a, a);
					let o = this.#F(a);
					o && (this.#b = !0, o === "again" && this.lagged.update((e) => e + 1)), this.frame.peek() === void 0 && this.frame.set(t.clone()), this.held.update((e) => e + 1);
					let s;
					try {
						s = await e.race(this.sync.wait(a).then(() => !0));
					} finally {
						this.held.update((e) => Math.max(0, e - 1));
					}
					if (!s || i !== this.#l) return;
					if (a < (this.timestamp.peek() ?? 0)) {
						this.#N("late");
						return;
					}
					this.timestamp.set(a), this.#V(a), this.frame.update((e) => (e?.close(), t.clone()));
				} finally {
					t.close();
				}
			},
			error: (e) => {
				console.error("video decoder error", e);
			}
		}, i = this.element ? new Z(n, {
			sync: this.sync,
			element: this.element,
			init: this.config.container.kind === "cmaf" ? _(this.config.container.init) : /* @__PURE__ */ new Uint8Array(),
			size: () => {
				let e = this.catalog.peek()?.video?.renditions?.[this.track];
				return e?.codedWidth && e.codedHeight ? {
					width: e.codedWidth,
					height: e.codedHeight
				} : void 0;
			},
			failed: () => this.#e?.(),
			lagged: (e) => {
				this.lagged.update((e) => e + 1), this.#t?.(e);
			}
		}) : new VideoDecoder(n);
		e.cleanup(() => {
			i.state !== "closed" && i.close();
		}), this.#D(e, i), this.config.container.kind === "cmaf" ? this.#T(e, t, i) : this.#w(e, t, i);
	}
	#w(e, t, n) {
		let i = this.config.container.kind === "loc" ? new u.Loc.Format("video") : new u.Legacy.Format(this.config), a = new u.Consumer(t, {
			format: i,
			maxAge: this.sync.out.backlog,
			patience: this.sync.out.patience
		});
		e.cleanup(() => a.close()), e.run((e) => {
			let t = e.get(a.buffered), n = e.get(this.#c);
			this.buffered.update(() => u.mergeBufferedRanges(t, n));
		});
		let o = {
			codec: this.config.codec,
			description: this.config.description ? d.Hex.toBytes(this.config.description) : void 0,
			displayAspectWidth: this.config.displayAspectWidth,
			displayAspectHeight: this.config.displayAspectHeight,
			optimizeForLatency: this.config.optimizeForLatency,
			flip: !1
		};
		n.configure(o), this.#R(e, n, o);
		let s, c;
		e.spawn(async () => {
			for (;;) {
				let e = await y(a);
				if (!e) break;
				let { frame: t } = e;
				if (this.#z(e.discontinuity, t?.timestamp, s) && (s = void 0), !t) continue;
				let i = c !== void 0 && e.group < c;
				if (this.stats.update((e) => ({
					frameCount: (e?.frameCount ?? 0) + +!i,
					bytesReceived: (e?.bytesReceived ?? 0) + t.payload.byteLength
				})), i) continue;
				let o = r.Milli.fromMicro(t.timestamp);
				this.sync.received(o, "video"), this.#h.ok();
				let l = new EncodedVideoChunk({
					type: t.keyframe ? "key" : "delta",
					data: t.payload,
					timestamp: t.timestamp
				});
				if (s !== void 0 && e.continuous && this.#B(r.Milli.fromMicro(s), r.Milli.fromMicro(t.timestamp)), s = t.timestamp, n.state === "closed") break;
				c = e.group, this.#O({
					chunk: l,
					group: e.group,
					timestamp: o
				});
			}
			this.#h.schedule(e, `video ${this.track}`);
		});
	}
	#T(e, t, n) {
		let i = this.config.container;
		if (i.kind !== "cmaf") return;
		let a = _(i.init), o = u.Cmaf.decodeInitSegment(a), s = this.config.description ? d.Hex.toBytes(this.config.description) : o.description, c = new u.Cmaf.Format(o), l = /* @__PURE__ */ new WeakMap(), f = new u.Consumer(t, {
			format: this.element ? { decode: (e) => {
				let t = c.decode(e);
				return t[0] && l.set(t[0].payload, e), t;
			} } : c,
			maxAge: this.sync.out.backlog,
			patience: this.sync.out.patience
		});
		e.cleanup(() => f.close()), e.run((e) => {
			let t = e.get(f.buffered), n = e.get(this.#c);
			this.buffered.update(() => u.mergeBufferedRanges(t, n));
		});
		let p = {
			codec: this.config.codec,
			description: s,
			displayAspectWidth: this.config.displayAspectWidth,
			displayAspectHeight: this.config.displayAspectHeight,
			optimizeForLatency: this.config.optimizeForLatency,
			flip: !1
		};
		n.configure(p), this.#R(e, n, p);
		let m, h;
		e.spawn(async () => {
			for (;;) {
				let e = await y(f);
				if (!e) break;
				let { frame: t } = e;
				if (this.#z(e.discontinuity, t?.timestamp, m) && (m = void 0), !t) continue;
				let i = h !== void 0 && e.group < h;
				if (this.stats.update((e) => ({
					frameCount: (e?.frameCount ?? 0) + +!i,
					bytesReceived: (e?.bytesReceived ?? 0) + t.payload.byteLength
				})), i) continue;
				let a = r.Milli.fromMicro(t.timestamp);
				if (this.sync.received(a, "video"), this.#h.ok(), m !== void 0 && e.continuous && this.#B(r.Milli.fromMicro(m), r.Milli.fromMicro(t.timestamp)), m = t.timestamp, n.state === "closed") break;
				h = e.group;
				let o = new EncodedVideoChunk({
					type: t.keyframe ? "key" : "delta",
					data: t.payload,
					timestamp: t.timestamp,
					duration: t.duration
				}), s = l.get(t.payload);
				s && nr.set(o, s), this.#O({
					chunk: o,
					group: e.group,
					timestamp: a
				});
			}
			this.#h.schedule(e, `video ${this.track}`);
		});
	}
	skipBacklog() {
		if (this.#f === void 0) return;
		let e = this.#f;
		this.#p = e;
		let t = this.#n.filter((t) => t.group > e);
		this.#N("skipped", this.#n.length - t.length), this.#n = t, this.#b = !1, this.#v = void 0, this.#x = void 0, this.#m?.(), this.#r?.();
	}
	#E() {
		let e = this.sync.now();
		return e !== void 0 && this.#x !== void 0 && this.#x < e;
	}
	#D(e, t) {
		let n, r = !1;
		this.#n = [], this.#j(), this.decoding.set(0);
		let i = (e = !1) => {
			clearTimeout(n), n = void 0;
			let a = this.#n[0]?.due, o = a === void 0 ? 0 : Math.max(0, performance.now() - a) * this.sync.clockRate;
			for (; this.#n.length > 0;) {
				if (t.state === "closed") return;
				let a = this.#n[0], s = r ? this.#k(a.timestamp) : void 0;
				if (!e && !this.element && s !== void 0 && s > this.#s) {
					let e = (s - this.#s) / this.sync.clockRate;
					a.due = performance.now() + e, n = setTimeout(() => i(), Math.min(e, qr));
					return;
				}
				if (this.#b && a.chunk.type === "key" && this.#f !== void 0 && a.group > this.#f && (this.#b = !1, this.#E())) {
					this.#N("drift"), this.skipBacklog();
					return;
				}
				if (this.#n.shift(), this.#L(a.group)) {
					this.#N("skipped");
					continue;
				}
				r = !0, this.#A(a.chunk.timestamp, a.timestamp, e ? void 0 : s, t.decodeQueueSize, o), this.#I(a.group, a.timestamp), this.#d.set(a.chunk.timestamp, this.#l), this.decoding.update((e) => e + 1), t.decode(a.chunk);
			}
		};
		this.#r = i, e.cleanup(() => {
			clearTimeout(n), this.#r = void 0, this.#n = [], this.#j();
		});
	}
	#O(e) {
		this.#n.push(e), this.#r?.();
	}
	#k(e) {
		if (this.sync.out.instant.peek()) return;
		let t = this.sync.now();
		return t === void 0 ? void 0 : e - t;
	}
	#A(e, t, n, r, i) {
		let a = this.#a, o = a === void 0 ? 0 : Math.max(0, a - t);
		this.#a = Math.max(a ?? t, t), a !== void 0 && n !== void 0 && n > 0 && r === 0 && this.#i.set(e, {
			at: performance.now(),
			reorder: o,
			late: i
		});
	}
	#j() {
		this.#i.clear(), this.#d.clear(), this.#a = void 0;
	}
	#M(e) {
		let t = performance.now(), n = (t - e.at) * this.sync.clockRate;
		for (this.#o.push({
			at: t,
			lead: Math.min(Gr, n + Ur + e.reorder + e.late)
		}); this.#o[0].at < t - Kr;) this.#o.shift();
		let r = Wr;
		for (let e of this.#o) r = Math.max(r, e.lead);
		this.#s = r;
	}
	#N(e, t = 1) {
		t <= 0 || this.dropped.update((n) => ({
			...n,
			[e]: n[e] + t
		}));
	}
	#P(e) {
		let t = this.sync.now();
		if (t === void 0 || this.#p !== void 0 || this.#_ === void 0 || e < this.#_) return !1;
		let n = r.Milli.sub(t, e);
		if (n < Rr) return this.#g = void 0, !1;
		let i = r.Milli.now();
		if (!this.#g) return this.#g = {
			at: i,
			lag: n
		}, !1;
		if (i - this.#g.at < zr) return !1;
		let a = this.#g.lag - n;
		return this.#g = a > zr / 2 ? {
			at: i,
			lag: n
		} : void 0, this.#g === void 0;
	}
	#F(e) {
		let t = this.sync.now();
		if (t === void 0 || this.#p !== void 0 || this.#b || this.#_ === void 0 || e < this.#_) return;
		let n = r.Milli.sub(t, e), i = r.Milli.now();
		if (n < Br) {
			this.#v = void 0;
			return;
		}
		if (!this.#v) {
			this.#v = {
				at: i,
				lag: n
			};
			return;
		}
		if (i - this.#v.at < Vr) return;
		let a = (this.#v.lag - n) / (i - this.#v.at);
		if (this.#v = void 0, a * 2 * Vr >= n) return;
		let o = i - this.#y < Hr;
		return this.#y = i, o ? "again" : "once";
	}
	#I(e, t) {
		this.#_ === void 0 && this.#f !== void 0 && e !== this.#f && (this.#_ = t), this.#f = e;
	}
	#L(e) {
		return this.#p === void 0 ? !1 : e <= this.#p || (this.#p = void 0, !1);
	}
	#R(e, t, n) {
		this.#m = () => {
			t.state === "configured" && (t.reset(), t.configure(n), this.#N("skipped", this.decoding.peek()), this.decoding.set(0), this.#j());
		}, e.cleanup(() => {
			this.#m = void 0;
		});
	}
	#z(e, t, n) {
		if (e === this.#u) return !1;
		if (!this.sync.out.buffered.peek()) {
			if (t === void 0) return !1;
			if (n !== void 0 && t > n) return this.#u = e, !1;
		}
		return this.#u = e, this.#r?.(!0), this.#l = e, this.#i.clear(), this.#a = void 0, this.timestamp.set(void 0), this.#c.set([]), this.sync.reset(), !0;
	}
	#B(e, t) {
		e > t || this.#c.mutate((n) => {
			for (let i of n) if (i.start <= t && i.end >= e) {
				i.start = r.Milli.min(i.start, e), i.end = r.Milli.max(i.end, t);
				return;
			}
			n.push({
				start: e,
				end: t
			}), n.sort((e, t) => e.start - t.start);
		});
	}
	#V(e) {
		this.#c.mutate((t) => {
			for (; t.length > 0;) {
				if (t[0].end >= e) {
					t[0].start = r.Milli.max(t[0].start, e);
					break;
				}
				t.shift();
			}
		});
	}
	releaseElement() {
		this.element && Z.release(this.element);
	}
	close() {
		this.#S.close(), this.frame.update((e) => {
			e?.close();
		}), this.keepElement || this.releaseElement();
	}
};
async function Xr(e) {
	if (!c.containerSupported(e.container)) {
		let t = e.container.kind === "unknown" ? e.container.raw.kind : e.container.kind;
		return console.warn(`video: ignoring rendition with unknown container: ${t}`), !1;
	}
	let t;
	if (e.description) t = d.Hex.toBytes(e.description);
	else if (e.container.kind === "cmaf") try {
		t = u.Cmaf.decodeInitSegment(_(e.container.init)).description;
	} catch (t) {
		return console.warn(`video: malformed CMAF init segment for codec ${e.codec}`, t), !1;
	}
	let { supported: n } = await VideoDecoder.isConfigSupported({
		codec: e.codec,
		description: t,
		displayAspectWidth: e.displayAspectWidth,
		displayAspectHeight: e.displayAspectHeight,
		optimizeForLatency: q(e).decoder.optimizeForLatency
	});
	if (n) return !0;
	if (e.codec.startsWith("avc3.")) {
		let n = `avc1.${e.codec.slice(5)}`;
		if ((await VideoDecoder.isConfigSupported({
			codec: n,
			description: t,
			displayAspectWidth: e.displayAspectWidth,
			displayAspectHeight: e.displayAspectHeight,
			optimizeForLatency: q(e).decoder.optimizeForLatency
		})).supported) return e.codec = n, !0;
	}
	return !1;
}
Object.assign(Xr, { [Qn]: tr });
//#endregion
//#region src/video/render-worker.ts?worklet
var Zr = new Blob(["//#region src/video/backing.ts\nconst performance$1 = globalThis.performance;\n/**\n* The canvas size to paint `display` at: the picture fitted into `box` (device pixels) times `scale`, never\n* larger than the source. A canvas that holds every source pixel of a 4K picture shown at 1000px costs a software\n* renderer its frame rate converting pixels nobody sees.\n*/\nfunction backing(display, box, scale) {\n	if (!box || box.width <= 0 || box.height <= 0) return display;\n	const fit = Math.min(1, scale * Math.min(box.width / display.width, box.height / display.height));\n	return {\n		width: Math.max(1, Math.round(display.width * fit)),\n		height: Math.max(1, Math.round(display.height * fit))\n	};\n}\nconst LEVELS = [\n	{\n		scale: 2,\n		smooth: true\n	},\n	{\n		scale: 2,\n		smooth: false\n	},\n	{\n		scale: 1,\n		smooth: true\n	},\n	{\n		scale: 1,\n		smooth: false\n	}\n];\nconst BUDGET_MS = 16;\nconst SAMPLES = 30;\nconst WARMUP_MS = 2e3;\n/**\n* Steps the paint down from the sharpest level while the median draw runs over budget, then stays. When no level\n* keeps up, settles on the fastest, unless a sharper one is within 10% of it.\n*/\nvar Ladder = class {\n	#level = 0;\n	#samples = [];\n	#tried = [];\n	#settled = false;\n	#from = performance$1.now() + WARMUP_MS;\n	get scale() {\n		return LEVELS[this.#level].scale;\n	}\n	get smooth() {\n		return LEVELS[this.#level].smooth;\n	}\n	/** Records one draw's duration; true when the level changed. */\n	record(ms) {\n		if (this.#settled || performance$1.now() < this.#from) return false;\n		this.#samples.push(ms);\n		if (this.#samples.length < SAMPLES) return false;\n		const sorted = this.#samples.sort((a, b) => a - b);\n		const median = sorted[sorted.length >> 1];\n		this.#samples = [];\n		this.#tried[this.#level] = median;\n		if (median <= BUDGET_MS) {\n			this.#settled = true;\n			return false;\n		}\n		if (this.#level < LEVELS.length - 1) {\n			this.#level++;\n			return true;\n		}\n		let best = 0;\n		for (let i = 1; i < this.#tried.length; i++) if (this.#tried[i] < this.#tried[best] * .9) best = i;\n		this.#settled = true;\n		const changed = best !== this.#level;\n		this.#level = best;\n		return changed;\n	}\n	reset() {\n		this.#level = 0;\n		this.#samples = [];\n		this.#tried = [];\n		this.#settled = false;\n		this.#from = performance$1.now() + WARMUP_MS;\n	}\n};\n//#endregion\n//#region src/video/presentation.ts\nfunction normalizeVideoRotation(rotation = 0) {\n	const normalized = (rotation % 360 + 360) % 360;\n	return Math.round(normalized / 90) % 4 * 90;\n}\n/** Return dimensions after applying a clockwise quarter-turn. */\nfunction rotateVideoDimensions(dimensions, rotation = 0) {\n	const normalized = normalizeVideoRotation(rotation);\n	return normalized === 90 || normalized === 270 ? {\n		width: dimensions.height,\n		height: dimensions.width\n	} : {\n		width: dimensions.width,\n		height: dimensions.height\n	};\n}\nfunction clean(value) {\n	return Object.is(value, -0) ? 0 : value;\n}\nfunction flipMatrix(matrix, width) {\n	const [a, b, c, d, e, f] = matrix;\n	return [\n		clean(-a),\n		clean(b),\n		clean(-c),\n		clean(d),\n		clean(width - e),\n		clean(f)\n	];\n}\n/** Return the canvas transform needed to render a catalog video presentation. */\nfunction canvasPresentationTransform(output, video) {\n	const rotation = normalizeVideoRotation(video?.rotation);\n	const source = rotateVideoDimensions(output, rotation);\n	let matrix;\n	switch (rotation) {\n		case 90:\n			matrix = [\n				0,\n				1,\n				-1,\n				0,\n				output.width,\n				0\n			];\n			break;\n		case 180:\n			matrix = [\n				-1,\n				0,\n				0,\n				-1,\n				output.width,\n				output.height\n			];\n			break;\n		case 270:\n			matrix = [\n				0,\n				-1,\n				1,\n				0,\n				0,\n				output.height\n			];\n			break;\n		default: matrix = [\n			1,\n			0,\n			0,\n			1,\n			0,\n			0\n		];\n	}\n	if (video?.flip) matrix = flipMatrix(matrix, output.width);\n	return {\n		matrix,\n		source\n	};\n}\n//#endregion\n//#region src/video/render-worker.ts\nconst performance = globalThis.performance;\nlet ctx = null;\nlet display;\nlet box;\nconst ladder = new Ladder();\nfunction clear(target) {\n	target.fillStyle = \"#000\";\n	target.fillRect(0, 0, target.canvas.width, target.canvas.height);\n}\nfunction fit() {\n	if (!ctx || !display) return;\n	const canvas = ctx.canvas;\n	const size = backing(display, box, ladder.scale);\n	if (canvas.width !== size.width || canvas.height !== size.height) {\n		const last = canvas.width > 0 && canvas.height > 0 ? canvas.transferToImageBitmap() : void 0;\n		canvas.width = size.width;\n		canvas.height = size.height;\n		if (last) {\n			ctx.drawImage(last, 0, 0, size.width, size.height);\n			last.close();\n		}\n	}\n	ctx.imageSmoothingEnabled = ladder.smooth;\n}\nself.onmessage = (event) => {\n	const msg = event.data;\n	switch (msg.type) {\n		case \"init\":\n			ctx = msg.canvas.getContext(\"2d\", { alpha: false });\n			break;\n		case \"resize\":\n			if (display?.width !== msg.display.width || display?.height !== msg.display.height || box?.width !== msg.box?.width || box?.height !== msg.box?.height) ladder.reset();\n			display = msg.display;\n			box = msg.box;\n			fit();\n			break;\n		case \"clear\":\n			if (ctx) clear(ctx);\n			break;\n		case \"frame\": {\n			const { frame, rotation, flip } = msg;\n			try {\n				if (!ctx) break;\n				const start = performance.now();\n				ctx.save();\n				if (rotation) clear(ctx);\n				if (!rotation) {\n					if (flip) {\n						ctx.scale(-1, 1);\n						ctx.translate(-ctx.canvas.width, 0);\n					}\n					ctx.drawImage(frame, 0, 0, ctx.canvas.width, ctx.canvas.height);\n				} else {\n					const transform = canvasPresentationTransform(ctx.canvas, {\n						rotation,\n						flip\n					});\n					ctx.setTransform(...transform.matrix);\n					ctx.drawImage(frame, 0, 0, transform.source.width, transform.source.height);\n				}\n				ctx.restore();\n				if (ladder.record(performance.now() - start)) fit();\n			} finally {\n				frame.close();\n				self.postMessage({ type: \"drawn\" });\n			}\n			break;\n		}\n	}\n};\n//#endregion\n"], { type: "application/javascript" }), Qr = URL.createObjectURL(Zr), $r = globalThis.performance, ei = /* @__PURE__ */ new WeakMap(), ti = new FinalizationRegistry((e) => e.terminate()), $ = class e {
	#e;
	#t = !1;
	#n = !1;
	#r;
	#i;
	#a;
	#o;
	#s;
	#c = 0;
	constructor(e) {
		this.#e = new Worker(Qr, { type: "module" });
		let t = e.transferControlToOffscreen();
		this.#e.onerror = (e) => {
			console.error("moq-watch: render worker failed", e.message), this.#n = !0, this.#t = !1, this.#r?.frame.close(), this.#r = void 0;
		}, this.#e.onmessage = () => {
			this.#t = !1, this.#i !== void 0 && this.#a?.($r.now() - this.#i), this.#i = void 0;
			let e = this.#r;
			this.#r = void 0, e && this.draw(e.frame, e.video, e.due);
		}, this.#l({
			type: "init",
			canvas: t
		}, [t]), ti.register(e, this.#e);
	}
	static for(t) {
		let n = ei.get(t);
		if (n) return n;
		if (!(typeof Worker > "u" || typeof t.transferControlToOffscreen != "function")) try {
			let n = new e(t);
			return ei.set(t, n), n;
		} catch (e) {
			console.warn("moq-watch: rendering on the main thread", e);
			return;
		}
	}
	get busy() {
		return this.#t;
	}
	get dropped() {
		return this.#c;
	}
	resize(e, t) {
		let n = (e, t) => e?.width === t?.width && e?.height === t?.height;
		n(e, this.#o) && n(t, this.#s) || (this.#o = e, this.#s = t, this.#l({
			type: "resize",
			display: e,
			box: t
		}));
	}
	set ondrawn(e) {
		this.#a = e;
	}
	draw(e, t, n) {
		if (this.#n) {
			e.close();
			return;
		}
		if (this.#t) {
			this.#r && this.#c++, this.#r?.frame.close(), this.#r = {
				frame: e,
				video: t,
				due: n
			};
			return;
		}
		this.#t = !0, this.#i = n, this.#l({
			type: "frame",
			frame: e,
			rotation: t?.rotation,
			flip: t?.flip
		}, [e]);
	}
	clear() {
		this.#r?.frame.close(), this.#r = void 0, this.#l({ type: "clear" });
	}
	#l(e, t = []) {
		this.#e.postMessage(e, t);
	}
}, ni = globalThis.performance, ri = 16, ii = 60, ai = 10, oi = 2, si = .15, ci = 4, li = 20, ui = .01, di = class {
	decoder;
	in;
	#e = {
		frame: new a(void 0),
		timestamp: new a(void 0),
		drawn: new a(0),
		visible: new a(!1)
	};
	out = s(this.#e);
	#t = new a(void 0);
	#n = [];
	#r;
	#i = [];
	#a = new a(void 0);
	#o = new a(void 0);
	#s = 0;
	#c = 0;
	#l = new i();
	constructor(e) {
		this.decoder = e.decoder, this.in = {
			canvas: o(e?.canvas),
			visible: o(e?.visible ?? "20%")
		}, this.#l.cleanup(this.decoder.sync.registerPresentation(this.#a)), this.#l.run((e) => {
			let t = e.get(this.#t);
			t instanceof $ && (t.ondrawn = (e) => this.#f(e), e.cleanup(() => {
				t.ondrawn = void 0;
			}));
		}), this.#l.run((e) => {
			let t = e.get(this.in.canvas);
			this.#t.set(t ? $.for(t) ?? t.getContext("2d") ?? void 0 : void 0);
		}), this.#l.run(this.#h.bind(this)), this.#l.run(this.#m.bind(this)), this.#l.run(this.#g.bind(this)), this.#l.run(this.#p.bind(this)), this.#l.run(this.#u.bind(this)), this.#l.run(this.#d.bind(this));
	}
	#u(e) {
		let t = e.get(this.in.canvas), n = e.get(this.decoder.out.element);
		if (!t || !n) return;
		n.style.cssText = "position:absolute;inset:0;width:100%;height:100%;object-fit:contain;pointer-events:none", n.disablePictureInPicture = !0, n.setAttribute("disablepictureinpicture", ""), t.after(n), this.#a.set(r.Milli(ri));
		let i = n.getVideoPlaybackQuality();
		e.interval(() => {
			let e = n.getVideoPlaybackQuality(), t = e.totalVideoFrames - e.droppedVideoFrames - (i.totalVideoFrames - i.droppedVideoFrames);
			i = e, t > 0 && this.#e.drawn.update((e) => e + t);
		}, 1e3), e.cleanup(() => {
			n.remove();
		});
	}
	#d(e) {
		let t = e.get(this.#t);
		if (!(t instanceof $) || e.get(this.decoder.out.element)) return;
		let n = this.#s, r = this.#c + t.dropped, i = 0;
		e.interval(() => {
			let e = this.#s - n, a = this.#c + t.dropped - r;
			n += e, r += a, i = !document.hidden && e >= li && a >= e * si ? i + 1 : 0, !(i < ci) && (i = 0, this.decoder.preferElement() && console.debug("moq-watch: the painter can't keep up, playing through MSE"));
		}, 1e3);
	}
	#f(e) {
		if (this.#e.drawn.update((e) => e + 1), this.#i.push(e), this.#i.length < ii) return;
		let t = this.#i.sort((e, t) => e - t)[this.#i.length >> 1];
		this.#i = [];
		let n = r.Milli(Math.round(t + ri)), i = this.#a.peek();
		(i === void 0 || Math.abs(n - i) >= ai) && this.#a.set(n);
	}
	#p(e) {
		let t = e.getAll([this.#t, this.decoder.out.display]);
		if (!t) return;
		let [n, r] = t, i = e.get(this.#o);
		if (n instanceof $) {
			n.resize(r, i);
			return;
		}
		let a = n.canvas;
		(a.width !== r.width || a.height !== r.height) && (a.width = r.width, a.height = r.height);
	}
	#m(e) {
		let t = e.get(this.in.canvas);
		if (!t || typeof ResizeObserver > "u") return;
		let n = new ResizeObserver((e) => {
			let t = e[e.length - 1], n = t.devicePixelContentBoxSize?.[0], r = t.contentBoxSize?.[0], i = n ? n.inlineSize : Math.round((r?.inlineSize ?? 0) * devicePixelRatio), a = n ? n.blockSize : Math.round((r?.blockSize ?? 0) * devicePixelRatio);
			if (i <= 0 || a <= 0) return;
			let o = this.#o.peek();
			(o?.width !== i || o.height !== a) && this.#o.set({
				width: i,
				height: a
			});
		});
		try {
			n.observe(t, { box: "device-pixel-content-box" });
		} catch {
			n.observe(t);
		}
		e.cleanup(() => n.disconnect());
	}
	#h(e) {
		let t = e.get(this.in.visible);
		if (t === "never") {
			this.#e.visible.set(!1);
			return;
		}
		if (t === "always") {
			this.#e.visible.set(!0), e.cleanup(() => this.#e.visible.set(!1));
			return;
		}
		let n = e.get(this.in.canvas);
		if (!n) {
			this.#e.visible.set(!1);
			return;
		}
		let r = !1, i = () => {
			this.#e.visible.set(r && !document.hidden);
		}, a = (e) => {
			for (let t of e) r = t.isIntersecting, i();
		}, o;
		try {
			o = new IntersectionObserver(a, {
				threshold: ui,
				rootMargin: t
			});
		} catch {
			console.warn(`moq-watch: invalid visible margin "${t}", using "0px"`), o = new IntersectionObserver(a, { threshold: ui });
		}
		i(), e.event(document, "visibilitychange", i), o.observe(n), e.cleanup(() => o.disconnect()), e.cleanup(() => this.#e.visible.set(!1));
	}
	#g(e) {
		let t = e.get(this.#t);
		if (!t) return;
		let n = e.get(this.decoder.out.frame), i = e.get(this.decoder.source.out.catalog);
		if (!n) this.#_();
		else if (n !== this.#r) for (this.#n.push({
			frame: n.clone(),
			due: ni.now()
		}), this.#s++; this.#n.length > oi;) this.#n.shift()?.frame.close();
		this.#r = n;
		let a, o = () => {
			if (a = void 0, !n) {
				this.#v(t, void 0, i), this.#e.frame.update((e) => {
					e?.close();
				}), this.#e.timestamp.set(void 0);
				return;
			}
			if (t instanceof $ && t.busy) for (; this.#n.length > 1;) this.#n.shift()?.frame.close(), this.#c++;
			let e = this.#n.shift();
			if (!e) {
				this.#v(t, n, i);
				return;
			}
			this.#v(t, e.frame, i, e.due), this.#e.frame.update((t) => (t?.close(), e.frame)), this.#e.timestamp.set(r.Milli.fromMicro(e.frame.timestamp)), this.#n.length > 0 && (a = requestAnimationFrame(o));
		};
		a = requestAnimationFrame(o), e.cleanup(() => {
			a !== void 0 && cancelAnimationFrame(a);
		});
	}
	#_() {
		for (let e of this.#n) e.frame.close();
		this.#n = [];
	}
	#v(e, t, n, r) {
		if (!(t && rr(t))) {
			if (e instanceof $) {
				t ? e.draw(t.clone(), n, r) : e.clear();
				return;
			}
			if (!t) {
				e.fillStyle = "#000", e.fillRect(0, 0, e.canvas.width, e.canvas.height);
				return;
			}
			if (e.save(), e.fillStyle = "#000", e.fillRect(0, 0, e.canvas.width, e.canvas.height), !n?.rotation) n?.flip && (e.scale(-1, 1), e.translate(-e.canvas.width, 0)), e.drawImage(t, 0, 0, e.canvas.width, e.canvas.height);
			else {
				let r = Or(e.canvas, n);
				e.setTransform(...r.matrix), e.drawImage(t, 0, 0, r.source.width, r.source.height);
			}
			e.restore(), r !== void 0 && this.#f(ni.now() - r);
		}
	}
	close() {
		this.#_(), this.#e.frame.update((e) => {
			e?.close();
		}), this.#e.timestamp.set(void 0), this.#l.close();
	}
};
//#endregion
//#region src/video/source.ts
function fi(e) {
	return (t) => {
		let n = [], r = [];
		for (let [i, a] of t) if (a.codedWidth && a.codedHeight) {
			let t = a.codedWidth * a.codedHeight;
			t <= e ? n.push({
				name: i,
				size: t
			}) : r.push({
				name: i,
				size: t
			});
		}
		return n.sort((e, t) => t.size - e.size), n.length > 0 ? n.map((e) => e.name) : r.length > 0 ? (r.sort((e, t) => e.size - t.size), [r[0].name]) : t.map(([e]) => e);
	};
}
function pi(e, t) {
	return (n) => {
		let r = [], i = [];
		for (let [a, o] of n) {
			if (!o.codedWidth || !o.codedHeight) continue;
			let n = o.codedWidth * o.codedHeight, s = e == null || o.codedWidth <= e, c = t == null || o.codedHeight <= t;
			s && c ? r.push({
				name: a,
				size: n
			}) : i.push({
				name: a,
				size: n
			});
		}
		return r.sort((e, t) => t.size - e.size), r.length > 0 ? r.map((e) => e.name) : i.length > 0 ? (i.sort((e, t) => e.size - t.size), [i[0].name]) : n.map(([e]) => e);
	};
}
function mi(e) {
	return (t) => {
		let n = [], r = [];
		for (let [i, a] of t) a.bitrate != null && a.bitrate <= e ? n.push({
			name: i,
			bitrate: a.bitrate
		}) : a.bitrate != null && r.push({
			name: i,
			bitrate: a.bitrate
		});
		return n.sort((e, t) => t.bitrate - e.bitrate), n.length > 0 ? n.map((e) => e.name) : r.length > 0 ? (r.sort((e, t) => e.bitrate - t.bitrate), [r[0].name]) : t.map(([e]) => e);
	};
}
function hi(e) {
	let t = e[0];
	for (let n of e) {
		let [, e] = n, [, r] = t, i = (e.codedWidth ?? 0) * (e.codedHeight ?? 0), a = (r.codedWidth ?? 0) * (r.codedHeight ?? 0);
		if (i !== a) {
			i > a && (t = n);
			continue;
		}
		(e.bitrate ?? 0) > (r.bitrate ?? 0) && (t = n);
	}
	return t[0];
}
function gi(e) {
	let t = Object.entries(e).filter(([, e]) => !e.stalled);
	if (t.length > 0) return Object.fromEntries(t);
	let n = Object.entries(e);
	if (n.length === 0) return {};
	let r = mi(0)(n), i = r.length === 1 ? r[0] : pi(0, 0)(n)[0];
	return { [i]: e[i] };
}
var _i = class {
	in;
	#e = {
		catalog: new a(void 0),
		available: new a({}),
		error: new a(void 0),
		track: new a(void 0),
		config: new a(void 0)
	};
	out = s(this.#e);
	#t = new i();
	#n = /* @__PURE__ */ new WeakMap();
	constructor(e) {
		this.in = {
			broadcast: o(e?.broadcast),
			target: o(e?.target),
			supported: o(e?.supported),
			probe: o(e?.probe)
		}, this.#t.run(this.#r.bind(this)), this.#t.run(this.#i.bind(this)), this.#t.run(this.#a.bind(this));
	}
	#r(e) {
		let t = e.get(this.in.broadcast);
		if (!t) return;
		let n = e.get(t.out.catalog)?.video;
		n && e.set(this.#e.catalog, n);
	}
	#i(e) {
		let t = e.get(this.in.supported);
		if (!t) {
			this.#e.error.set(void 0);
			return;
		}
		let n = e.get(this.#e.catalog)?.renditions ?? {};
		this.#e.error.set(void 0);
		let r = this.#n.get(t);
		r || (r = /* @__PURE__ */ new Map(), this.#n.set(t, r));
		let i = new Set(Object.keys(n));
		for (let e of r.keys()) i.has(e) || r.delete(e);
		e.spawn(async () => {
			let i = {};
			for (let [a, o] of Object.entries(n)) {
				let n = t[Qn], s = n ? n(o) : JSON.stringify(o), c = r.get(a), l = !1;
				if (c?.key === s) l = c.supported;
				else {
					let i = !1;
					try {
						l = await e.race(t(o));
					} catch (e) {
						i = !0, console.warn(`[Source] video rendition ${a} (${o.codec}) support probe failed; treating as unsupported`, e);
					}
					!i && l !== void 0 && r.set(a, {
						key: n ? n(o) : JSON.stringify(o),
						supported: l
					});
				}
				if (e.abort.aborted) return;
				l && (i[a] = o);
			}
			let a = Object.keys(i).length === 0 && Object.keys(n).length > 0 ? "unsupported" : void 0;
			a === "unsupported" && console.warn("[Source] No supported video renditions found:", n), this.#e.error.set(a), this.#e.available.set(i);
		});
	}
	#a(e) {
		let t = e.get(this.#e.available), n = e.get(this.in.target);
		if (n?.name && n.name in t) {
			let r = t[n.name];
			e.set(this.#e.track, n.name), e.set(this.#e.config, r);
			return;
		}
		let r = gi(t);
		if (Object.keys(r).length === 0) return;
		let i = n;
		if (!n?.bitrate) {
			let t = e.get(this.in.probe)?.estimatedRecvRate;
			if (t != null) {
				let e = Math.round(t * .8);
				i = {
					...n,
					bitrate: e
				};
			}
		}
		let a = this.#o(r, i);
		if (!a) return;
		let o = r[a];
		e.set(this.#e.track, a), e.set(this.#e.config, o);
	}
	#o(e, t) {
		let n = Object.entries(e);
		if (n.length === 0) return;
		if (n.length === 1) return n[0][0];
		let r = [];
		if (t?.pixels != null && r.push(fi(t.pixels)), (t?.width != null || t?.height != null) && r.push(pi(t.width, t.height)), t?.bitrate != null && r.push(mi(t.bitrate)), r.length === 0) return hi(n);
		let i = r.map((e) => e(n)), a = i.map((e) => new Set(e));
		for (let e of i[0]) if (a.every((t) => t.has(e))) return e;
		console.warn("conflicting rendition filters, no rendition satisfies all criteria");
	}
	close() {
		this.#t.close();
	}
}, vi = class {
	in;
	broadcast;
	sync;
	text;
	video;
	audio;
	renderer;
	emitter;
	textRenderer;
	#e = new a(!1);
	#t = new a(!1);
	#n = new a(!1);
	#r = new i();
	constructor(e = {}) {
		this.in = s({
			origin: o(e.origin),
			name: o(e.name ?? n.empty()),
			enabled: o(e.enabled ?? !0),
			announced: o(e.announced ?? !0),
			catalogFormat: o(e.catalogFormat),
			catalog: o(e.catalog),
			probe: o(e.probe),
			canvas: o(e.canvas),
			container: o(e.container),
			paused: o(e.paused ?? !1),
			volume: o(e.volume ?? .5),
			muted: o(e.muted ?? !1),
			visible: o(e.visible ?? "20%"),
			delay: o(e.delay ?? "auto"),
			buffer: o(e.buffer ?? r.Milli.zero),
			target: o(e.target),
			captions: o(e.captions)
		}), this.broadcast = new Rn(this.in), this.#r.cleanup(() => this.broadcast.close());
		let t = new _i({
			broadcast: this.broadcast,
			target: this.in.target,
			supported: Jr.supported,
			probe: this.in.probe
		}), i = new En({
			broadcast: this.broadcast,
			supported: xn.supported
		});
		this.#r.cleanup(() => {
			t.close(), i.close();
		}), this.text = new Zn({
			broadcast: this.broadcast,
			target: this.in.captions
		}), this.#r.cleanup(() => this.text.close()), this.sync = new Ie({
			delay: this.in.delay,
			buffer: this.in.buffer,
			probe: this.in.probe
		}), this.#r.cleanup(() => this.sync.close()), this.video = new Jr({
			source: t,
			sync: this.sync,
			enabled: this.#e
		}), this.audio = new xn({
			source: i,
			sync: this.sync,
			enabled: this.#t
		}), this.#r.cleanup(() => {
			this.video.close(), this.audio.close();
		}), this.emitter = new Tn({
			source: this.audio,
			volume: this.in.volume,
			muted: this.in.muted,
			paused: this.in.paused
		}), this.renderer = new di({
			decoder: this.video,
			canvas: this.in.canvas,
			visible: this.in.visible
		}), this.#r.cleanup(() => {
			this.emitter.close(), this.renderer.close();
		}), this.textRenderer = new Jn({
			source: this.text,
			sync: this.sync,
			container: this.in.container,
			enabled: this.#n
		}), this.#r.cleanup(() => this.textRenderer.close()), this.#r.run((e) => {
			e.get(this.in.paused), e.get(t.out.track), this.sync.settle();
		}), this.#r.run((e) => {
			e.get(this.in.name), this.sync.reset(), this.audio.reset();
		}), this.#r.run((e) => {
			this.#n.set(e.get(this.in.enabled) && !e.get(this.in.paused));
		}), this.#r.run((e) => {
			this.#t.set(e.get(this.in.enabled) && e.get(this.emitter.out.enabled));
		}), this.#r.run((e) => {
			let t = e.get(this.renderer.out.visible);
			e.get(this.in.enabled) ? e.get(this.in.paused) ? this.#e.set(t && !e.get(this.renderer.out.frame)) : this.#e.set(t) : this.#e.set(!1);
		});
	}
	reset() {
		this.sync.reset(), this.audio.reset();
	}
	close() {
		this.#r.close();
	}
};
//#endregion
export { xn as _, Zn as a, je as b, qn as c, Kn as d, Un as f, Tn as g, En as h, Jr as i, Wn as l, Ln as m, _i as n, Xn as o, Rn as p, di as r, Jn as s, vi as t, Gn as u, D as v, Ie as x, be as y };

//# sourceMappingURL=player-CpKv6ewc.js.map