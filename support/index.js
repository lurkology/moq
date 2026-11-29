import { Connection as e } from "@moq/net";
//#region src/support/index.ts
var t = navigator.userAgent.toLowerCase().includes("firefox"), n = {
	aac: "mp4a.40.2",
	opus: "opus",
	av1: "av01.0.08M.08",
	h264: "avc1.640028",
	h265: "hev1.1.6.L93.B0",
	vp9: "vp09.00.10.08",
	vp8: "vp8"
};
async function r(e) {
	return globalThis.AudioDecoder ? (await AudioDecoder.isConfigSupported({
		codec: n[e],
		numberOfChannels: 2,
		sampleRate: 48e3
	})).supported === !0 : !1;
}
async function i(e) {
	let r = await VideoDecoder.isConfigSupported({
		codec: n[e],
		hardwareAcceleration: "prefer-software"
	}), i = await VideoDecoder.isConfigSupported({
		codec: n[e],
		hardwareAcceleration: "prefer-hardware"
	});
	return {
		hardware: t || i.config?.hardwareAcceleration !== "prefer-hardware" ? void 0 : i.supported === !0,
		software: r.supported === !0
	};
}
async function a() {
	return {
		webtransport: e.isWebTransportSupported() ? "full" : "partial",
		audio: {
			decoding: {
				aac: await r("aac"),
				opus: await r("opus") ? "full" : "partial"
			},
			render: typeof AudioContext < "u" && typeof AudioBufferSourceNode < "u"
		},
		video: {
			decoding: typeof VideoDecoder < "u" ? {
				h264: await i("h264"),
				h265: await i("h265"),
				vp8: await i("vp8"),
				vp9: await i("vp9"),
				av1: await i("av1")
			} : void 0,
			render: typeof OffscreenCanvas < "u" && typeof CanvasRenderingContext2D < "u"
		}
	};
}
//#endregion
export { a as isSupported };

//# sourceMappingURL=index.js.map