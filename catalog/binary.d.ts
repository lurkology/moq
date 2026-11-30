import * as z from "zod/mini";
/**
 * Schema for a single binary track: application data published as opaque payloads.
 *
 * The entry says how to read the track, so a consumer needs the track name and nothing else about
 * the application. Prefer a {@link JsonConfig} track when the payloads are JSON, so a generic
 * consumer can read them.
 *
 * A *loose* object: fields this build doesn't recognize pass through untouched, so an entry using
 * a future mode or compression round-trips rather than losing the fields that describe it.
 */
export declare const BinaryConfigSchema: z.ZodMiniObject<{
    broadcast: z.ZodMiniOptional<z.ZodMiniType<import("./path").RelativeBroadcast, string, z.core.$ZodTypeInternals<import("./path").RelativeBroadcast, string>>>;
    mode: z.ZodMiniString<string>;
    compression: z.ZodMiniOptional<z.ZodMiniString<string>>;
    mime: z.ZodMiniOptional<z.ZodMiniString<string>>;
    bitrate: z.ZodMiniOptional<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">>;
    jitter: z.ZodMiniOptional<z.ZodMiniPipe<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">, z.ZodMiniTransform<(number & z.$brand<"u53">) | undefined, number & z.$brand<"u53">>>>;
    delay: z.ZodMiniOptional<z.ZodMiniPipe<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">, z.ZodMiniTransform<(number & z.$brand<"u53">) | undefined, number & z.$brand<"u53">>>>;
}, z.core.$loose>;
/**
 * Schema for the catalog `binary` section: a map of track name to config.
 *
 * Not a rendition set: entries are distinct tracks, not alternatives to choose between. The map
 * key is the track name to subscribe to.
 */
export declare const BinarySchema: z.ZodMiniObject<{
    tracks: z.ZodMiniRecord<z.ZodMiniString<string>, z.ZodMiniObject<{
        broadcast: z.ZodMiniOptional<z.ZodMiniType<import("./path").RelativeBroadcast, string, z.core.$ZodTypeInternals<import("./path").RelativeBroadcast, string>>>;
        mode: z.ZodMiniString<string>;
        compression: z.ZodMiniOptional<z.ZodMiniString<string>>;
        mime: z.ZodMiniOptional<z.ZodMiniString<string>>;
        bitrate: z.ZodMiniOptional<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">>;
        jitter: z.ZodMiniOptional<z.ZodMiniPipe<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">, z.ZodMiniTransform<(number & z.$brand<"u53">) | undefined, number & z.$brand<"u53">>>>;
        delay: z.ZodMiniOptional<z.ZodMiniPipe<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">, z.ZodMiniTransform<(number & z.$brand<"u53">) | undefined, number & z.$brand<"u53">>>>;
    }, z.core.$loose>>;
}, z.core.$strip>;
/** The catalog binary section: data tracks keyed by track name. */
export type Binary = z.infer<typeof BinarySchema>;
/** How to read one binary track. */
export type BinaryConfig = z.infer<typeof BinaryConfigSchema>;
//# sourceMappingURL=binary.d.ts.map