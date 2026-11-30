import * as z from "@zod/mini";
/** Schema for a catalog track reference, identified by name. */
export declare const TrackSchema: z.ZodMiniObject<{
    name: z.ZodMiniString<string>;
}, z.core.$strip>;
/** A catalog track reference, identified by name. */
export type Track = z.infer<typeof TrackSchema>;
//# sourceMappingURL=track.d.ts.map