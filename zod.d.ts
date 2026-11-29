/**
 * Helpers for reading and writing Zod-validated JSON frames on a track or group.
 *
 * @module
 */
import type * as z from "@zod/mini";
import type * as group from "./group.ts";
import type * as track from "./track.ts";
/** Read the next JSON frame and validate it against the schema. Returns undefined at end of stream. */
export declare function read<T = unknown>(source: track.Ordered | group.Consumer, schema: z.ZodMiniType<T>): Promise<T | undefined>;
/** Validate a value against the schema, then write it as a JSON frame. */
export declare function write<T = unknown>(source: track.Producer | group.Producer, value: T, schema: z.ZodMiniType<T>): void;
//# sourceMappingURL=zod.d.ts.map