import * as z from "@zod/mini";
/** Schema for a single video rendition's decoder config. Mirrors WebCodecs VideoDecoderConfig. */
export declare const VideoConfigSchema: z.ZodMiniObject<{
    broadcast: z.ZodMiniOptional<z.ZodMiniType<import("./path").RelativeBroadcast, string, z.core.$ZodTypeInternals<import("./path").RelativeBroadcast, string>>>;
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
/**
 * Schema for the catalog video section: renditions plus display size, rotation, and flip.
 * Renditions mirror WebCodecs VideoDecoderConfig (https://w3c.github.io/webcodecs/#video-decoder-config).
 */
export declare const VideoSchema: z.ZodMiniUnion<readonly [z.ZodMiniObject<{
    renditions: z.ZodMiniRecord<z.ZodMiniString<string>, z.ZodMiniObject<{
        broadcast: z.ZodMiniOptional<z.ZodMiniType<import("./path").RelativeBroadcast, string, z.core.$ZodTypeInternals<import("./path").RelativeBroadcast, string>>>;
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
        broadcast: z.ZodMiniOptional<z.ZodMiniType<import("./path").RelativeBroadcast, string, z.core.$ZodTypeInternals<import("./path").RelativeBroadcast, string>>>;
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
            broadcast?: import("./path").RelativeBroadcast | undefined;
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
        broadcast?: import("./path").RelativeBroadcast | undefined;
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
}[]>>]>;
/** The catalog video section: renditions keyed by track name plus display options. */
export type Video = z.infer<typeof VideoSchema>;
/** Decoder config for a single video rendition. */
export type VideoConfig = z.infer<typeof VideoConfigSchema>;
//# sourceMappingURL=video.d.ts.map