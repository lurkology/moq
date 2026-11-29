import type * as Catalog from "@moq/hang/catalog";
/** Internal key used to describe which fields can change a support probe's result. */
export declare const supportCacheKey: unique symbol;
/** The catalog fields that determine the demuxer and WebCodecs decoder instance. */
export type DecoderConfig = Pick<Catalog.VideoConfig, "codec" | "container" | "description" | "displayAspectWidth" | "displayAspectHeight"> & {
    optimizeForLatency: boolean;
};
/** The routing and decoder state whose changes require a new playback pipeline. */
export type PlaybackIdentity = {
    broadcast: Catalog.VideoConfig["broadcast"];
    decoder: DecoderConfig;
};
/** Reduce a rendition config to the fields that require a new playback pipeline. */
export declare function playbackIdentity(config: Catalog.VideoConfig): PlaybackIdentity;
/** Return a stable cache key for the fields used by the WebCodecs support probe. */
export declare function decoderConfigKey(config: Catalog.VideoConfig): string;
//# sourceMappingURL=config.d.ts.map