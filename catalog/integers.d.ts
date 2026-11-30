import * as z from "@zod/mini";
/**
 * Branded type for 8-bit unsigned integers (0-255)
 */
export declare const u8Schema: z.core.$ZodBranded<z.ZodMiniNumber<number>, "u8", "out">;
/** Branded 8-bit unsigned integer (0-255). */
export type U8 = z.infer<typeof u8Schema>;
/**
 * Branded type for 53-bit unsigned integers (JavaScript's MAX_SAFE_INTEGER)
 * This represents the maximum safe integer in JavaScript (2^53 - 1)
 */
export declare const u53Schema: z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">;
/** Branded unsigned integer up to JavaScript's MAX_SAFE_INTEGER (2^53 - 1). */
export type U53 = z.infer<typeof u53Schema>;
/**
 * Branded type for nonzero 53-bit unsigned integers: a timescale, which zero cannot express.
 */
export declare const nonzeroU53Schema: z.core.$ZodBranded<z.ZodMiniNumber<number>, "u53", "out">;
/**
 * Convenience function to create a u8 value
 */
export declare function u8(value: number): U8;
/**
 * Convenience function to create a u53 value
 */
export declare function u53(value: number): U53;
//# sourceMappingURL=integers.d.ts.map