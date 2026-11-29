import type * as Catalog from "@moq/hang/catalog";
import { Time } from "@moq/net";
/** The catalog fields that determine the demuxer and WebCodecs decoder instance. */
export type DecoderConfig = Pick<Catalog.AudioConfig, "codec" | "container" | "description" | "sampleRate" | "numberOfChannels">;
/** The routing and decoder state whose changes require a replacement subscription. */
export type PlaybackIdentity = {
    broadcast: Catalog.AudioConfig["broadcast"];
    decoder: DecoderConfig;
};
/** Reduce a rendition config to the fields that require a new decoder. */
export declare function decoderConfig(config: Catalog.AudioConfig): DecoderConfig;
/** Reduce a rendition config to the fields that require a replacement subscription. */
export declare function playbackIdentity(config: Catalog.AudioConfig): PlaybackIdentity;
/**
 * The sync buffer a rendition needs, in milliseconds: its catalog `delay` behind the broadcast's
 * earliest rendition plus its own jitter.
 */
export declare function playbackJitter(config: Catalog.AudioConfig): Time.Milli;
//# sourceMappingURL=config.d.ts.map