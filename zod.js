/**
 * Helpers for reading and writing Zod-validated JSON frames on a track or group.
 *
 * @module
 */
/** Read the next JSON frame and validate it against the schema. Returns undefined at end of stream. */
export async function read(source, schema) {
    const next = await source.readJson();
    if (next === undefined)
        return undefined; // only treat undefined as EOF, not other falsy values
    return schema.parse(next);
}
/** Validate a value against the schema, then write it as a JSON frame. */
export function write(source, value, schema) {
    const valid = schema.parse(value);
    source.writeJson(valid);
}
//# sourceMappingURL=zod.js.map