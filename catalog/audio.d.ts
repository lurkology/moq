import * as z from "@zod/mini";
/**
 * Schema for a single audio rendition's decoder config.
 * Mirrors WebCodecs AudioDecoderConfig (https://w3c.github.io/webcodecs/#audio-decoder-config).
 */
export declare const AudioConfigSchema: z.ZodMiniObject<{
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
    sampleRate: z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">;
    numberOfChannels: z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">;
    bitrate: z.ZodMiniOptional<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">>;
    jitter: z.ZodMiniOptional<z.ZodMiniPipe<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">, z.ZodMiniTransform<(number & z.$brand<"u53">) | undefined, number & z.$brand<"u53">>>>;
    delay: z.ZodMiniOptional<z.ZodMiniPipe<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">, z.ZodMiniTransform<(number & z.$brand<"u53">) | undefined, number & z.$brand<"u53">>>>;
}, z.core.$strip>;
/** Schema for the catalog audio section: a map of track name to rendition config. */
export declare const AudioSchema: z.ZodMiniUnion<readonly [z.ZodMiniObject<{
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
        sampleRate: z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">;
        numberOfChannels: z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">;
        bitrate: z.ZodMiniOptional<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">>;
        jitter: z.ZodMiniOptional<z.ZodMiniPipe<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">, z.ZodMiniTransform<(number & z.$brand<"u53">) | undefined, number & z.$brand<"u53">>>>;
        delay: z.ZodMiniOptional<z.ZodMiniPipe<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">, z.ZodMiniTransform<(number & z.$brand<"u53">) | undefined, number & z.$brand<"u53">>>>;
    }, z.core.$strip>;
}, z.core.$strip>, z.ZodMiniTransform<{
    renditions: {
        [x: string]: {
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
        sampleRate: number & z.$brand<"u53">;
        numberOfChannels: number & z.$brand<"u53">;
        bitrate?: (number & z.$brand<"u53">) | undefined;
        jitter?: (number & z.$brand<"u53">) | undefined;
        delay?: (number & z.$brand<"u53">) | undefined;
    };
}>>]>;
/** The catalog audio section: renditions keyed by track name. */
export type Audio = z.infer<typeof AudioSchema>;
/** Decoder config for a single audio rendition. */
export type AudioConfig = z.infer<typeof AudioConfigSchema>;
//# sourceMappingURL=audio.d.ts.map