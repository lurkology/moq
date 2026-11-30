import type * as Moq from "@moq/net";
import * as z from "@zod/mini";
import type { RelativeBroadcast } from "./path";
/**
 * The root catalog: the base sections every hang broadcast carries.
 *
 * The media sections are `video`, `audio`, and `text`, alongside the broadcast's `archive`
 * (the segment index and any durable recording) and its `clock` (the one wall-clock mapping);
 * `json` and `binary` list application data tracks that aren't media. A section is omitted
 * when it holds no tracks.
 *
 * This is a *loose* object: unknown root sections pass through validation untouched, so an
 * application can add its own sections (e.g. `scte35`) without modifying hang. A base consumer
 * ignores the extra sections; an extended consumer validates them with its own schema, typically
 * built via `z.extend(RootSchema, { ... })`.
 */
export declare const RootSchema: z.ZodMiniObject<{
    video: z.ZodMiniOptional<z.ZodMiniUnion<readonly [z.ZodMiniObject<{
        renditions: z.ZodMiniRecord<z.ZodMiniString<string>, z.ZodMiniObject<{
            broadcast: z.ZodMiniOptional<z.ZodMiniType<RelativeBroadcast, string, z.core.$ZodTypeInternals<RelativeBroadcast, string>>>;
            label: z.ZodMiniOptional<z.ZodMiniString<string>>;
            codec: z.ZodMiniString<string>;
            container: z.ZodMiniDefault<z.ZodMiniUnion<readonly [z.ZodMiniDiscriminatedUnion<[z.ZodMiniObject<{
                kind: z.ZodMiniLiteral<"legacy">;
            }, z.core.$strip>, z.ZodMiniObject<{
                kind: z.ZodMiniLiteral<"cmaf">;
                init: z.ZodMiniBase64;
            }, z.core.$strip>, z.ZodMiniObject<{
                kind: z.ZodMiniLiteral<"loc">;
            }, z.core.$strip>], "kind">, z.ZodMiniPipe<z.ZodMiniObject<{
                kind: z.ZodMiniString<string>;
            }, z.core.$loose>, z.ZodMiniTransform<{
                kind: "unknown";
                raw: {
                    [x: string]: unknown;
                    kind: string;
                };
            }, {
                [x: string]: unknown;
                kind: string;
            }>>]>>;
            description: z.ZodMiniOptional<z.ZodMiniString<string>>;
            codedWidth: z.ZodMiniOptional<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">>;
            codedHeight: z.ZodMiniOptional<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">>;
            displayAspectWidth: z.ZodMiniOptional<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">>;
            displayAspectHeight: z.ZodMiniOptional<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">>;
            framerate: z.ZodMiniOptional<z.ZodMiniNumber<number>>;
            bitrate: z.ZodMiniOptional<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">>;
            stalled: z.ZodMiniOptional<z.ZodMiniBoolean<boolean>>;
            optimizeForLatency: z.ZodMiniOptional<z.ZodMiniBoolean<boolean>>;
            jitter: z.ZodMiniOptional<z.ZodMiniPipe<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">, z.ZodMiniTransform<(number & z.$brand<"u53">) | undefined, number & z.$brand<"u53">>>>;
            delay: z.ZodMiniOptional<z.ZodMiniPipe<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">, z.ZodMiniTransform<(number & z.$brand<"u53">) | undefined, number & z.$brand<"u53">>>>;
        }, z.core.$strip>>;
        display: z.ZodMiniOptional<z.ZodMiniObject<{
            width: z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">;
            height: z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">;
        }, z.core.$strip>>;
        rotation: z.ZodMiniOptional<z.ZodMiniNumber<number>>;
        flip: z.ZodMiniOptional<z.ZodMiniBoolean<boolean>>;
    }, z.core.$strip>, z.ZodMiniPipe<z.ZodMiniArray<z.ZodMiniObject<{
        track: z.ZodMiniObject<{
            name: z.ZodMiniString<string>;
        }, z.core.$strip>;
        config: z.ZodMiniObject<{
            broadcast: z.ZodMiniOptional<z.ZodMiniType<RelativeBroadcast, string, z.core.$ZodTypeInternals<RelativeBroadcast, string>>>;
            label: z.ZodMiniOptional<z.ZodMiniString<string>>;
            codec: z.ZodMiniString<string>;
            container: z.ZodMiniDefault<z.ZodMiniUnion<readonly [z.ZodMiniDiscriminatedUnion<[z.ZodMiniObject<{
                kind: z.ZodMiniLiteral<"legacy">;
            }, z.core.$strip>, z.ZodMiniObject<{
                kind: z.ZodMiniLiteral<"cmaf">;
                init: z.ZodMiniBase64;
            }, z.core.$strip>, z.ZodMiniObject<{
                kind: z.ZodMiniLiteral<"loc">;
            }, z.core.$strip>], "kind">, z.ZodMiniPipe<z.ZodMiniObject<{
                kind: z.ZodMiniString<string>;
            }, z.core.$loose>, z.ZodMiniTransform<{
                kind: "unknown";
                raw: {
                    [x: string]: unknown;
                    kind: string;
                };
            }, {
                [x: string]: unknown;
                kind: string;
            }>>]>>;
            description: z.ZodMiniOptional<z.ZodMiniString<string>>;
            codedWidth: z.ZodMiniOptional<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">>;
            codedHeight: z.ZodMiniOptional<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">>;
            displayAspectWidth: z.ZodMiniOptional<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">>;
            displayAspectHeight: z.ZodMiniOptional<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">>;
            framerate: z.ZodMiniOptional<z.ZodMiniNumber<number>>;
            bitrate: z.ZodMiniOptional<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">>;
            stalled: z.ZodMiniOptional<z.ZodMiniBoolean<boolean>>;
            optimizeForLatency: z.ZodMiniOptional<z.ZodMiniBoolean<boolean>>;
            jitter: z.ZodMiniOptional<z.ZodMiniPipe<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">, z.ZodMiniTransform<(number & z.$brand<"u53">) | undefined, number & z.$brand<"u53">>>>;
            delay: z.ZodMiniOptional<z.ZodMiniPipe<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">, z.ZodMiniTransform<(number & z.$brand<"u53">) | undefined, number & z.$brand<"u53">>>>;
        }, z.core.$strip>;
    }, z.core.$strip>>, z.ZodMiniTransform<{
        renditions: {
            [k: string]: {
                broadcast?: RelativeBroadcast | undefined;
                label?: string | undefined;
                codec: string;
                container: {
                    kind: "legacy";
                } | {
                    kind: "cmaf";
                    init: string;
                } | {
                    kind: "loc";
                } | {
                    kind: "unknown";
                    raw: {
                        [x: string]: unknown;
                        kind: string;
                    };
                };
                description?: string | undefined;
                codedWidth?: (number & z.$brand<"u53">) | undefined;
                codedHeight?: (number & z.$brand<"u53">) | undefined;
                displayAspectWidth?: (number & z.$brand<"u53">) | undefined;
                displayAspectHeight?: (number & z.$brand<"u53">) | undefined;
                framerate?: number | undefined;
                bitrate?: (number & z.$brand<"u53">) | undefined;
                stalled?: boolean | undefined;
                optimizeForLatency?: boolean | undefined;
                jitter?: (number & z.$brand<"u53">) | undefined;
                delay?: (number & z.$brand<"u53">) | undefined;
            };
        };
        display: {
            width: number & z.$brand<"u53">;
            height: number & z.$brand<"u53">;
        } | undefined;
        rotation: undefined;
        flip: undefined;
    }, {
        track: {
            name: string;
        };
        config: {
            broadcast?: RelativeBroadcast | undefined;
            label?: string | undefined;
            codec: string;
            container: {
                kind: "legacy";
            } | {
                kind: "cmaf";
                init: string;
            } | {
                kind: "loc";
            } | {
                kind: "unknown";
                raw: {
                    [x: string]: unknown;
                    kind: string;
                };
            };
            description?: string | undefined;
            codedWidth?: (number & z.$brand<"u53">) | undefined;
            codedHeight?: (number & z.$brand<"u53">) | undefined;
            displayAspectWidth?: (number & z.$brand<"u53">) | undefined;
            displayAspectHeight?: (number & z.$brand<"u53">) | undefined;
            framerate?: number | undefined;
            bitrate?: (number & z.$brand<"u53">) | undefined;
            stalled?: boolean | undefined;
            optimizeForLatency?: boolean | undefined;
            jitter?: (number & z.$brand<"u53">) | undefined;
            delay?: (number & z.$brand<"u53">) | undefined;
        };
    }[]>>]>>;
    audio: z.ZodMiniOptional<z.ZodMiniUnion<readonly [z.ZodMiniObject<{
        renditions: z.ZodMiniRecord<z.ZodMiniString<string>, z.ZodMiniObject<{
            broadcast: z.ZodMiniOptional<z.ZodMiniType<RelativeBroadcast, string, z.core.$ZodTypeInternals<RelativeBroadcast, string>>>;
            label: z.ZodMiniOptional<z.ZodMiniString<string>>;
            codec: z.ZodMiniString<string>;
            container: z.ZodMiniDefault<z.ZodMiniUnion<readonly [z.ZodMiniDiscriminatedUnion<[z.ZodMiniObject<{
                kind: z.ZodMiniLiteral<"legacy">;
            }, z.core.$strip>, z.ZodMiniObject<{
                kind: z.ZodMiniLiteral<"cmaf">;
                init: z.ZodMiniBase64;
            }, z.core.$strip>, z.ZodMiniObject<{
                kind: z.ZodMiniLiteral<"loc">;
            }, z.core.$strip>], "kind">, z.ZodMiniPipe<z.ZodMiniObject<{
                kind: z.ZodMiniString<string>;
            }, z.core.$loose>, z.ZodMiniTransform<{
                kind: "unknown";
                raw: {
                    [x: string]: unknown;
                    kind: string;
                };
            }, {
                [x: string]: unknown;
                kind: string;
            }>>]>>;
            description: z.ZodMiniOptional<z.ZodMiniString<string>>;
            sampleRate: z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">;
            numberOfChannels: z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">;
            bitrate: z.ZodMiniOptional<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">>;
            jitter: z.ZodMiniOptional<z.ZodMiniPipe<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">, z.ZodMiniTransform<(number & z.$brand<"u53">) | undefined, number & z.$brand<"u53">>>>;
            delay: z.ZodMiniOptional<z.ZodMiniPipe<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">, z.ZodMiniTransform<(number & z.$brand<"u53">) | undefined, number & z.$brand<"u53">>>>;
        }, z.core.$strip>>;
    }, z.core.$strip>, z.ZodMiniPipe<z.ZodMiniObject<{
        track: z.ZodMiniObject<{
            name: z.ZodMiniString<string>;
        }, z.core.$strip>;
        config: z.ZodMiniObject<{
            broadcast: z.ZodMiniOptional<z.ZodMiniType<RelativeBroadcast, string, z.core.$ZodTypeInternals<RelativeBroadcast, string>>>;
            label: z.ZodMiniOptional<z.ZodMiniString<string>>;
            codec: z.ZodMiniString<string>;
            container: z.ZodMiniDefault<z.ZodMiniUnion<readonly [z.ZodMiniDiscriminatedUnion<[z.ZodMiniObject<{
                kind: z.ZodMiniLiteral<"legacy">;
            }, z.core.$strip>, z.ZodMiniObject<{
                kind: z.ZodMiniLiteral<"cmaf">;
                init: z.ZodMiniBase64;
            }, z.core.$strip>, z.ZodMiniObject<{
                kind: z.ZodMiniLiteral<"loc">;
            }, z.core.$strip>], "kind">, z.ZodMiniPipe<z.ZodMiniObject<{
                kind: z.ZodMiniString<string>;
            }, z.core.$loose>, z.ZodMiniTransform<{
                kind: "unknown";
                raw: {
                    [x: string]: unknown;
                    kind: string;
                };
            }, {
                [x: string]: unknown;
                kind: string;
            }>>]>>;
            description: z.ZodMiniOptional<z.ZodMiniString<string>>;
            sampleRate: z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">;
            numberOfChannels: z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">;
            bitrate: z.ZodMiniOptional<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">>;
            jitter: z.ZodMiniOptional<z.ZodMiniPipe<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">, z.ZodMiniTransform<(number & z.$brand<"u53">) | undefined, number & z.$brand<"u53">>>>;
            delay: z.ZodMiniOptional<z.ZodMiniPipe<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">, z.ZodMiniTransform<(number & z.$brand<"u53">) | undefined, number & z.$brand<"u53">>>>;
        }, z.core.$strip>;
    }, z.core.$strip>, z.ZodMiniTransform<{
        renditions: {
            [x: string]: {
                broadcast?: RelativeBroadcast | undefined;
                label?: string | undefined;
                codec: string;
                container: {
                    kind: "legacy";
                } | {
                    kind: "cmaf";
                    init: string;
                } | {
                    kind: "loc";
                } | {
                    kind: "unknown";
                    raw: {
                        [x: string]: unknown;
                        kind: string;
                    };
                };
                description?: string | undefined;
                sampleRate: number & z.$brand<"u53">;
                numberOfChannels: number & z.$brand<"u53">;
                bitrate?: (number & z.$brand<"u53">) | undefined;
                jitter?: (number & z.$brand<"u53">) | undefined;
                delay?: (number & z.$brand<"u53">) | undefined;
            };
        };
    }, {
        track: {
            name: string;
        };
        config: {
            broadcast?: RelativeBroadcast | undefined;
            label?: string | undefined;
            codec: string;
            container: {
                kind: "legacy";
            } | {
                kind: "cmaf";
                init: string;
            } | {
                kind: "loc";
            } | {
                kind: "unknown";
                raw: {
                    [x: string]: unknown;
                    kind: string;
                };
            };
            description?: string | undefined;
            sampleRate: number & z.$brand<"u53">;
            numberOfChannels: number & z.$brand<"u53">;
            bitrate?: (number & z.$brand<"u53">) | undefined;
            jitter?: (number & z.$brand<"u53">) | undefined;
            delay?: (number & z.$brand<"u53">) | undefined;
        };
    }>>]>>;
    archive: z.ZodMiniCatch<z.ZodMiniOptional<z.ZodMiniObject<{
        track: z.ZodMiniString<string>;
        timescale: z.ZodMiniDefault<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">>;
        durationMax: z.ZodMiniOptional<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">>;
        replay: z.ZodMiniOptional<z.ZodMiniType<RelativeBroadcast, string, z.core.$ZodTypeInternals<RelativeBroadcast, string>>>;
        store: z.ZodMiniOptional<z.ZodMiniURL>;
        version: z.ZodMiniOptional<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">>;
    }, z.core.$strip>>>;
    clock: z.ZodMiniOptional<z.ZodMiniObject<{
        wall: z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">;
        timescale: z.ZodMiniDefault<z.ZodMiniNumber<number>>;
    }, z.core.$strip>>;
    text: z.ZodMiniOptional<z.ZodMiniUnion<readonly [z.ZodMiniObject<{
        renditions: z.ZodMiniRecord<z.ZodMiniString<string>, z.ZodMiniObject<{
            broadcast: z.ZodMiniOptional<z.ZodMiniType<RelativeBroadcast, string, z.core.$ZodTypeInternals<RelativeBroadcast, string>>>;
            format: z.ZodMiniString<string>;
            role: z.ZodMiniDefault<z.ZodMiniString<string>>;
            lang: z.ZodMiniOptional<z.ZodMiniString<string>>;
            label: z.ZodMiniOptional<z.ZodMiniString<string>>;
            container: z.ZodMiniDefault<z.ZodMiniUnion<readonly [z.ZodMiniDiscriminatedUnion<[z.ZodMiniObject<{
                kind: z.ZodMiniLiteral<"legacy">;
            }, z.core.$strip>, z.ZodMiniObject<{
                kind: z.ZodMiniLiteral<"cmaf">;
                init: z.ZodMiniBase64;
            }, z.core.$strip>, z.ZodMiniObject<{
                kind: z.ZodMiniLiteral<"loc">;
            }, z.core.$strip>], "kind">, z.ZodMiniPipe<z.ZodMiniObject<{
                kind: z.ZodMiniString<string>;
            }, z.core.$loose>, z.ZodMiniTransform<{
                kind: "unknown";
                raw: {
                    [x: string]: unknown;
                    kind: string;
                };
            }, {
                [x: string]: unknown;
                kind: string;
            }>>]>>;
            jitter: z.ZodMiniOptional<z.ZodMiniPipe<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">, z.ZodMiniTransform<(number & z.$brand<"u53">) | undefined, number & z.$brand<"u53">>>>;
            delay: z.ZodMiniOptional<z.ZodMiniPipe<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">, z.ZodMiniTransform<(number & z.$brand<"u53">) | undefined, number & z.$brand<"u53">>>>;
        }, z.core.$strip>>;
    }, z.core.$strip>, z.ZodMiniPipe<z.ZodMiniCustom<unknown, unknown>, z.ZodMiniTransform<undefined, unknown>>]>>;
    json: z.ZodMiniOptional<z.ZodMiniUnion<readonly [z.ZodMiniObject<{
        tracks: z.ZodMiniRecord<z.ZodMiniString<string>, z.ZodMiniObject<{
            broadcast: z.ZodMiniOptional<z.ZodMiniType<RelativeBroadcast, string, z.core.$ZodTypeInternals<RelativeBroadcast, string>>>;
            mode: z.ZodMiniString<string>;
            compression: z.ZodMiniOptional<z.ZodMiniString<string>>;
            schema: z.ZodMiniOptional<z.ZodMiniString<string>>;
            bitrate: z.ZodMiniOptional<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">>;
            jitter: z.ZodMiniOptional<z.ZodMiniPipe<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">, z.ZodMiniTransform<(number & z.$brand<"u53">) | undefined, number & z.$brand<"u53">>>>;
            delay: z.ZodMiniOptional<z.ZodMiniPipe<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">, z.ZodMiniTransform<(number & z.$brand<"u53">) | undefined, number & z.$brand<"u53">>>>;
        }, z.core.$loose>>;
    }, z.core.$strip>, z.ZodMiniPipe<z.ZodMiniCustom<unknown, unknown>, z.ZodMiniTransform<undefined, unknown>>]>>;
    binary: z.ZodMiniOptional<z.ZodMiniUnion<readonly [z.ZodMiniObject<{
        tracks: z.ZodMiniRecord<z.ZodMiniString<string>, z.ZodMiniObject<{
            broadcast: z.ZodMiniOptional<z.ZodMiniType<RelativeBroadcast, string, z.core.$ZodTypeInternals<RelativeBroadcast, string>>>;
            mode: z.ZodMiniString<string>;
            compression: z.ZodMiniOptional<z.ZodMiniString<string>>;
            mime: z.ZodMiniOptional<z.ZodMiniString<string>>;
            bitrate: z.ZodMiniOptional<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">>;
            jitter: z.ZodMiniOptional<z.ZodMiniPipe<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">, z.ZodMiniTransform<(number & z.$brand<"u53">) | undefined, number & z.$brand<"u53">>>>;
            delay: z.ZodMiniOptional<z.ZodMiniPipe<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">, z.ZodMiniTransform<(number & z.$brand<"u53">) | undefined, number & z.$brand<"u53">>>>;
        }, z.core.$loose>>;
    }, z.core.$strip>, z.ZodMiniPipe<z.ZodMiniCustom<unknown, unknown>, z.ZodMiniTransform<undefined, unknown>>]>>;
}, z.core.$loose>;
/** The root catalog object: the media and archive sections, the data track sections, plus any app extensions. */
export type Root = z.infer<typeof RootSchema>;
/** Maximum number of video, audio, and text renditions accepted in one catalog update. */
export declare const MAX_RENDITIONS = 64;
/** A catalog update announced more media renditions than a reader will retain. */
export declare class TooManyRenditions extends Error {
    readonly count: number;
    constructor(count: number);
}
/** Refuse an update with too many media renditions. */
export declare function checkRenditions(root: Root): Root;
/** A catalog update carried a `broadcast` reference that walks above its reader's root. */
export declare class EscapingBroadcast extends Error {
    /** The offending reference, normalized. */
    readonly broadcast: RelativeBroadcast;
    constructor(broadcast: RelativeBroadcast);
}
/** Refuse an update with a `broadcast` reference that walks above the root from `base`. */
export declare function checkResolvable(root: Root, base: Moq.Path.Valid): Root;
/**
 * Subscribe to a broadcast's catalog and iterate validated root updates.
 *
 * Throws {@link TooManyRenditions} or {@link EscapingBroadcast} on an update that fails
 * validation. `broadcast` references are checked against the handle's `path` and yielded
 * unresolved.
 */
export declare function watch(broadcast: Moq.Broadcast.Consumer): AsyncIterable<Root>;
//# sourceMappingURL=root.d.ts.map