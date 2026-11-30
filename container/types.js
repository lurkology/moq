/* @ts-self-types="./types.d.ts" */
import { Time } from "@moq/net";
/** Merge two sets of buffered ranges into a single sorted, non-overlapping list. */
export function mergeBufferedRanges(a, b) {
    if (a.length === 0)
        return b;
    if (b.length === 0)
        return a;
    const result = [];
    const all = [...a, ...b].sort((x, y) => x.start - y.start);
    for (const range of all) {
        const last = result.at(-1);
        if (last && last.end >= range.start) {
            last.end = Time.Milli.max(last.end, range.end);
        }
        else {
            result.push({ ...range });
        }
    }
    return result;
}
//# sourceMappingURL=types.js.map