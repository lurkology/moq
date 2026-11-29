import type * as Catalog from "@moq/hang/catalog";

/** Internal key used to describe which fields can change a support probe's result. */
export const supportCacheKey = Symbol("supportCacheKey");

/** The catalog fields that determine the demuxer and WebCodecs decoder instance. */
export type DecoderConfig = Pick<
	Catalog.VideoConfig,
	"codec" | "container" | "description" | "displayAspectWidth" | "displayAspectHeight"
> & {
	optimizeForLatency: boolean;
};

// Past this many pixels a second a decoder with frame threading off can fall behind real time: Firefox decodes a 4K
// AV1 stream at about 60 fps with `optimizeForLatency`, and at three times that without it, for about three frames of
// decode delay, which the playout delay covers.
const LOW_LATENCY_PIXEL_RATE = 2560 * 1440 * 60;

/** The routing and decoder state whose changes require a new playback pipeline. */
export type PlaybackIdentity = {
	broadcast: Catalog.VideoConfig["broadcast"];
	decoder: DecoderConfig;
};

/** Reduce a rendition config to the fields that require a new playback pipeline. */
export function playbackIdentity(config: Catalog.VideoConfig): PlaybackIdentity {
	return {
		broadcast: config.broadcast,
		decoder: {
			codec: config.codec,
			container: config.container,
			description: config.description,
			displayAspectWidth: config.displayAspectWidth,
			displayAspectHeight: config.displayAspectHeight,
			optimizeForLatency: config.optimizeForLatency ?? lowLatency(config),
		},
	};
}

/** Whether a rendition decodes fast enough with frame threading off, which saves a few frames of delay. */
function lowLatency(config: Catalog.VideoConfig): boolean {
	if (!config.codedWidth || !config.codedHeight) return true;
	return config.codedWidth * config.codedHeight * (config.framerate ?? 60) <= LOW_LATENCY_PIXEL_RATE;
}

/** Return a stable cache key for the fields used by the WebCodecs support probe. */
export function decoderConfigKey(config: Catalog.VideoConfig): string {
	return JSON.stringify(playbackIdentity(config).decoder);
}
