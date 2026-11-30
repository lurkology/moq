import * as z from "zod/mini";
/**
 * The cue serialization format of a text track, mirroring the Rust `TextFormat`.
 *
 * Known values are `"vtt"` (WebVTT), `"ttml"` (TTML/IMSC1), and `"utf8"` (raw text). Any other
 * string is an unrecognized format the consumer should ignore. The frame timestamp always carries
 * the cue's start time, so a relay never parses the payload.
 */
export declare const TextFormatSchema: z.ZodMiniString<string>;
/**
 * The accessibility role of a text track, mirroring the Rust `TextRole`.
 *
 * Known values are `"subtitle"` (dialogue only) and `"caption"` (all audio, i.e. SDH). It is a
 * plain string rather than an enum because the vocabulary is borrowed from
 * [draft-ietf-moq-msf](https://datatracker.ietf.org/doc/draft-ietf-moq-msf/) and is expected to
 * grow: an unrecognized role must leave the rendition listed (and republishable verbatim), not
 * drop the catalog's captions. Treat anything else as `"subtitle"`.
 */
export declare const TextRoleSchema: z.ZodMiniString<string>;
/**
 * Schema for a single text (caption/subtitle) rendition.
 *
 * Unlike audio and video there is no WebCodecs decoder for text: the consumer parses each cue's
 * payload directly (per {@link TextFormatSchema}) and renders it as an overlay.
 */
export declare const TextConfigSchema: z.ZodMiniObject<{
    broadcast: z.ZodMiniOptional<z.ZodMiniType<import("./path").RelativeBroadcast, string, z.core.$ZodTypeInternals<import("./path").RelativeBroadcast, string>>>;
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
}, z.core.$strip>;
/** Schema for the catalog text section: a map of track name to rendition config. */
export declare const TextSchema: z.ZodMiniObject<{
    renditions: z.ZodMiniRecord<z.ZodMiniString<string>, z.ZodMiniObject<{
        broadcast: z.ZodMiniOptional<z.ZodMiniType<import("./path").RelativeBroadcast, string, z.core.$ZodTypeInternals<import("./path").RelativeBroadcast, string>>>;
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
}, z.core.$strip>;
/** The catalog text section: renditions keyed by track name. */
export type Text = z.infer<typeof TextSchema>;
/** Config for a single text rendition. */
export type TextConfig = z.infer<typeof TextConfigSchema>;
/** The accessibility role of a text track. */
export type TextRole = z.infer<typeof TextRoleSchema>;
//# sourceMappingURL=text.d.ts.map