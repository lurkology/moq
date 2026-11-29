import * as Path from "./path.js";
/** Normalize public group bounds into an inclusive start and exclusive end. */
export function groupBounds(groups = {}) {
    const bound = (value, start) => {
        if (value === undefined)
            return undefined;
        if ((value.included === undefined) === (value.excluded === undefined)) {
            throw new Error("a group bound must be either included or excluded");
        }
        const sequence = value.included ?? value.excluded;
        if (sequence === undefined || !Number.isSafeInteger(sequence) || sequence < 0) {
            throw new Error("a group bound must be a non-negative safe integer");
        }
        return sequence + (start ? Number(value.excluded !== undefined) : Number(value.included !== undefined));
    };
    return { start: bound(groups.start, true) ?? 0, end: bound(groups.end, false) };
}
/**
 * The announce-interest prefix a scope needs on a prefix-shaped wire: its literal head.
 * The peer echoes every suffix beneath it, and the caller filters what arrives.
 */
export function scopeHead(scope) {
    return Path.from(scope.head);
}
/**
 * Whether a segment of `path` below `prefix` starts with `.`, which hides it from announce
 * discovery unless the request opts in. A path at or above the prefix never hides.
 */
export function hiddenBelow(prefix, path) {
    const below = Path.stripPrefix(prefix, path);
    return below !== null && Path.parts(below).some((part) => part.startsWith("."));
}
/**
 * Where each carried route lands under the requested prefix: its suffix beneath the
 * prefix, or the empty suffix for a route above it, where the most specific such route
 * wins the way a request through the prefix would resolve.
 */
export function presented(prefix, table, carries) {
    const out = new Map();
    let rootLen = -1;
    const requested = Path.Pattern.subtree(prefix);
    for (const [covered, candidates] of table) {
        if (!carries(covered))
            continue;
        if (Path.hasPrefix(covered, prefix)) {
            if (covered.length < rootLen)
                continue;
            // A scoped route covers only what it claims, so the best one that can serve the prefix wins.
            const snap = candidates.find((candidate) => !candidate.claim || candidate.claim.overlaps(requested));
            if (!snap)
                continue;
            rootLen = covered.length;
            out.set(Path.empty(), snap);
            continue;
        }
        const suffix = Path.stripPrefix(prefix, covered);
        if (suffix !== null && candidates.length > 0)
            out.set(suffix, candidates[0]);
    }
    return out;
}
/** Whether the announced prefix's subtree overlaps `scope`. */
export function scopeOverlaps(scope, prefix) {
    return scope.overlaps(Path.Pattern.subtree(prefix));
}
/** What `scope` captures from an exact announced prefix, if it pins every wildcard. */
export function scopeCaptures(scope, prefix) {
    return scope.captures(Path.Pattern.literal(prefix));
}
/** Hooks assigned in static blocks by the owning class. */
export const hooks = {
    makeRequest: () => {
        throw new Error("track.ts not loaded");
    },
    pendingTrackProducer: () => {
        throw new Error("track.ts not loaded");
    },
    tryRecvGroup: () => {
        throw new Error("track.ts not loaded");
    },
    groupChanged: () => {
        throw new Error("track.ts not loaded");
    },
    exemptFetch: () => {
        throw new Error("track.ts not loaded");
    },
    replaceGroups: () => {
        throw new Error("track.ts not loaded");
    },
    groupTimestamp: () => {
        throw new Error("group.ts not loaded");
    },
    groupLatest: () => {
        throw new Error("group.ts not loaded");
    },
    expireGroup: () => {
        throw new Error("group.ts not loaded");
    },
    guardGroup: () => {
        throw new Error("group.ts not loaded");
    },
    readGroupFrame: () => {
        throw new Error("group.ts not loaded");
    },
    evictGroup: () => {
        throw new Error("group.ts not loaded");
    },
    attachAnnouncer: () => {
        throw new Error("broadcast.ts not loaded");
    },
    stampPath: () => {
        throw new Error("broadcast.ts not loaded");
    },
};
//# sourceMappingURL=internal.js.map