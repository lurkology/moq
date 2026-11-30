import * as z from "zod/mini";
/**
 * Schema for a single JSON track: application data published as a live JSON document or log.
 *
 * The entry says how to read the track, so a consumer needs the track name and nothing else about
 * the application.
 *
 * A *loose* object: fields this build doesn't recognize pass through untouched, so an entry using
 * a future mode or compression round-trips rather than losing the fields that describe it.
 */
export declare const JsonConfigSchema: z.ZodMiniObject<{
    broadcast: z.ZodMiniOptional<z.ZodMiniType<import("./path").RelativeBroadcast, string, z.core.$ZodTypeInternals<import("./path").RelativeBroadcast, string>>>;
    mode: z.ZodMiniString<string>;
    compression: z.ZodMiniOptional<z.ZodMiniString<string>>;
    schema: z.ZodMiniOptional<z.ZodMiniString<string>>;
    bitrate: z.ZodMiniOptional<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">>;
    jitter: z.ZodMiniOptional<z.ZodMiniPipe<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">, z.ZodMiniTransform<(number & z.$brand<"u53">) | undefined, number & z.$brand<"u53">>>>;
    delay: z.ZodMiniOptional<z.ZodMiniPipe<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">, z.ZodMiniTransform<(number & z.$brand<"u53">) | undefined, number & z.$brand<"u53">>>>;
}, z.core.$loose>;
/**
 * Schema for the catalog `json` section: a map of track name to config.
 *
 * Not a rendition set: entries are distinct tracks, not alternatives to choose between. The map
 * key is the track name to subscribe to.
 */
export declare const JsonSchema: z.ZodMiniObject<{
    tracks: z.ZodMiniRecord<z.ZodMiniString<string>, z.ZodMiniObject<{
        broadcast: z.ZodMiniOptional<z.ZodMiniType<import("./path").RelativeBroadcast, string, z.core.$ZodTypeInternals<import("./path").RelativeBroadcast, string>>>;
        mode: z.ZodMiniString<string>;
        compression: z.ZodMiniOptional<z.ZodMiniString<string>>;
        schema: z.ZodMiniOptional<z.ZodMiniString<string>>;
        bitrate: z.ZodMiniOptional<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">>;
        jitter: z.ZodMiniOptional<z.ZodMiniPipe<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">, z.ZodMiniTransform<(number & z.$brand<"u53">) | undefined, number & z.$brand<"u53">>>>;
        delay: z.ZodMiniOptional<z.ZodMiniPipe<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">, z.ZodMiniTransform<(number & z.$brand<"u53">) | undefined, number & z.$brand<"u53">>>>;
    }, z.core.$loose>>;
}, z.core.$strip>;
/** The catalog JSON section: data tracks keyed by track name. */
export type Json = z.infer<typeof JsonSchema>;
/** How to read one JSON track. */
export type JsonConfig = z.infer<typeof JsonConfigSchema>;
//# sourceMappingURL=json.d.ts.map