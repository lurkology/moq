import * as z from "@zod/mini";
/**
 * A container this build does not recognize, preserved verbatim.
 *
 * The original object is kept verbatim under `raw`, so nothing about the rendition is lost and a
 * republisher can write it back out unchanged. Such a rendition must be ignored, not decoded.
 *
 * Recognized kinds are rejected here so they can only ever parse through their own strict
 * schema. Without that, a malformed known container (`{"kind":"cmaf"}` with no `init`) would
 * fall through to this arm, still report as CMAF, and hand decoders an undefined init segment.
 */
export declare const UnknownContainerSchema: z.ZodMiniPipe<z.ZodMiniObject<{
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
}>>;
/**
 * Container format for frame timestamp encoding and frame payload structure.
 *
 * - "legacy": QUIC VarInt timestamp prefix followed by the raw codec payload.
 *             Timestamps are in microseconds.
 * - "cmaf": Fragmented MP4 container - frames contain complete moof+mdat fragments.
 *           The init segment (ftyp+moov) is base64-encoded in the catalog.
 * - "loc": Low Overhead Container (draft-ietf-moq-loc). Each frame has a small
 *          property block followed by the codec payload.
 *
 * Anything else parses as {@link UnknownContainerSchema} instead of throwing, so one rendition
 * using a future container does not take down the rest of the catalog.
 */
export declare const ContainerSchema: z.ZodMiniDefault<z.ZodMiniUnion<readonly [z.ZodMiniDiscriminatedUnion<[z.ZodMiniObject<{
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
/**
 * The per-frame container format declared in the catalog.
 *
 * A discriminated union: `container.kind === "cmaf"` narrows and gives you `init`. An
 * unrecognized container arrives as `{ kind: "unknown", raw }` rather than widening `kind`,
 * so tolerating a future container costs no type safety here.
 */
export type Container = z.infer<typeof ContainerSchema>;
/** The CMAF variant of {@link Container}, carrying the base64 init segment. */
export type CmafContainer = Extract<Container, {
    kind: "cmaf";
}>;
/** Whether a container can be decoded by this build, i.e. its `kind` is recognized. */
export declare function containerSupported(container: Container): boolean;
//# sourceMappingURL=container.d.ts.map