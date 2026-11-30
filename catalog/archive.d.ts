import * as z from "@zod/mini";
/** The moq epoch (2020-01-01T00:00:00Z) in Unix-epoch milliseconds. */
export declare const MOQ_EPOCH_UNIX_MILLIS = 1577836800000;
/**
 * The recording object format advertised in {@link Archive.version} when a store is present.
 */
export declare const ARCHIVE_VERSION = 1;
/**
 * Discovers the broadcast's segment index and any durable archive.
 *
 * This is the catalog's one name for the segment index: a live publisher sets the
 * timeline fields (`track`, `timescale`, `durationMax`) alone, and a recording
 * also names the replay broadcast and object store those ranges live under. Every
 * advertised range is FETCHable; with a store they are durable. There is no sibling
 * `timeline` entry. Wall-clock mapping lives at the catalog root (`clock`), not here.
 */
export declare const ArchiveSchema: z.ZodMiniObject<{
    track: z.ZodMiniString<string>;
    timescale: z.ZodMiniDefault<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">>;
    durationMax: z.ZodMiniOptional<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">>;
    replay: z.ZodMiniOptional<z.ZodMiniType<import("./path").RelativeBroadcast, string, z.core.$ZodTypeInternals<import("./path").RelativeBroadcast, string>>>;
    store: z.ZodMiniOptional<z.ZodMiniURL>;
    version: z.ZodMiniOptional<z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">>;
}, z.core.$strip>;
/** The catalog's root archive entry: the timeline track plus optional replay, store, and version. */
export type Archive = z.infer<typeof ArchiveSchema>;
//# sourceMappingURL=archive.d.ts.map