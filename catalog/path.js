/* @ts-self-types="./path.d.ts" */
import { Path } from "@moq/net";
import * as z from "@zod/mini";
/**
 * Zod schema for a relative broadcast reference stored in a catalog (a rendition's
 * `broadcast` field, e.g. "./source"). Normalizes the input the same way the Rust
 * `path::Relative` type does so JS and Rust agree byte-for-byte after deserialization.
 * Resolve it against the catalog broadcast's own path with `Path.tryResolve`, which returns
 * `undefined` for a reference that walks above the root: hang requires rejecting such a catalog.
 */
export const RelativeBroadcastSchema = z.pipe(z.string(), z.transform(Path.normalizeRelative));
//# sourceMappingURL=path.js.map