/**
 * A broadcast path that provides safe prefix matching operations.
 *
 * This module provides path-aware operations that respect delimiter boundaries,
 * preventing issues like "foo" matching "foobar".
 *
 * Paths are automatically trimmed of leading and trailing slashes on creation,
 * making all slashes implicit at boundaries. A path names a point in the origin's
 * tree from its root; a leading slash never escapes that root. The same type names
 * an exact broadcast and the prefix a route or announcement covers, so a broadcast's
 * own path is the prefix it announces. See {@link Relative} for `..`-style references.
 *
 * {@link Pattern} and {@link Patterns} are re-exported from `@moq/pattern`, the owner of
 * the v1 grammar and algebra. Literal path construction and wire decoding retain
 * their existing behavior.
 *
 * @example
 * ```typescript
 * // Creation automatically trims slashes
 * const path1 = Path.from("/foo/bar/");
 * const path2 = Path.from("foo/bar");
 * console.log(path1 === path2); // true
 *
 * // Multiple arguments are joined with "/"
 * const path3 = Path.from("api", "v1", "users");
 * console.log(path3); // "api/v1/users"
 *
 * // Safe prefix matching
 * const base = Path.from("api/v1");
 * console.log(Path.hasPrefix(Path.from("api"), base)); // true
 * console.log(Path.hasPrefix(Path.from("api/v1"), base)); // true
 *
 * const joined = Path.join(base, Path.from("users"));
 * console.log(joined); // "api/v1/users"
 * ```
 */
export type Valid = string & {
    __brand: "Name";
};
/**
 * A relative reference from one broadcast to another, as a hang catalog carries it.
 *
 * It may contain `..` and is meaningful only once {@link resolve}d against a base
 * {@link Valid} path. It never crosses the wire on its own. Build one with
 * {@link normalizeRelative} or {@link relative}.
 */
export type Relative = string & {
    __brand: "Relative";
};
/**
 * Maximum number of slash-separated parts in a path.
 *
 * Matches the IETF moq-transport limit of 32 fields in a namespace tuple.
 * moq-lite enforces the same bound when decoding paths off the wire.
 */
export declare const MAX_PARTS = 32;
/** Build a path from one or more components, joining with "/" and trimming redundant slashes. */
export declare function from(...paths: string[]): Valid;
/** Split a path into its slash-separated parts. The empty path has no parts. */
export declare function parts(path: Valid): string[];
/**
 * Validate an untrusted wire string as a path, enforcing {@link MAX_PARTS}.
 *
 * Throws when the path has too many parts; use at wire decode sites.
 */
export declare function decode(raw: string): Valid;
/**
 * Validate a path before writing it to the wire, enforcing {@link MAX_PARTS}.
 *
 * Throws when the path has too many parts; use at wire encode sites so we never
 * emit a path the remote side is required to reject.
 */
export declare function encode(path: Valid): Valid;
/**
 * Check if a path has the given prefix, respecting path boundaries.
 *
 * Unlike String.startsWith, this ensures that "foo" does not match "foobar".
 * The prefix must either:
 * - Be exactly equal to the path
 * - Be followed by a '/' delimiter in the original path
 * - Be empty (matches everything)
 *
 * @example
 * ```typescript
 * const path = Path.from("foo/bar");
 * console.log(Path.hasPrefix(Path.from("foo"), path)); // true
 * console.log(Path.hasPrefix(Path.from("foo/"), path)); // true (trailing slash ignored)
 * console.log(Path.hasPrefix(Path.from("fo"), path)); // false
 *
 * const path2 = Path.from("foobar");
 * console.log(Path.hasPrefix(Path.from("foo"), path2)); // false
 * ```
 */
export declare function hasPrefix(prefix: Valid, path: Valid): boolean;
/**
 * Strip the given prefix from a path, returning the suffix.
 *
 * Returns null if the prefix doesn't match according to hasPrefix rules.
 *
 * @example
 * ```typescript
 * const path = Path.from("foo/bar/baz");
 * const suffix = Path.stripPrefix(Path.from("foo"), path);
 * console.log(suffix); // "bar/baz"
 *
 * const suffix2 = Path.stripPrefix(Path.from("foo/"), path);
 * console.log(suffix2); // "bar/baz"
 *
 * const noMatch = Path.stripPrefix(Path.from("notfound"), path);
 * console.log(noMatch); // null
 * ```
 */
export declare function stripPrefix(prefix: Valid, path: Valid): Valid | null;
/**
 * Join two path components together.
 *
 * @example
 * ```typescript
 * const base = Path.from("foo");
 * const joined = Path.join(base, Path.from("bar"));
 * console.log(joined); // "foo/bar"
 * ```
 */
export declare function join(path: Valid, other: Valid): Valid;
/** The empty path, which is a prefix of every path. */
export declare function empty(): Valid;
/**
 * Normalize a relative path reference: trim leading/trailing slashes, drop empty
 * segments, and drop redundant `.` segments. A reference made only of `.` segments
 * normalizes to `.` because it names the base's parent, while empty names the base.
 * `..` is preserved and only interpreted by {@link resolve}.
 *
 * Mirrors the Rust `path::Relative::new` normalization, so JS and Rust agree
 * byte-for-byte on the stored form. Two callers comparing normalized strings can
 * detect equivalent references while preserving the distinction between `""` and `"."`.
 */
export declare function normalizeRelative(rel: string): Relative;
/**
 * Resolve a relative path reference against a base path.
 *
 * A non-empty reference replaces the last segment of the base, matching relative URL
 * resolution. `..` segments then pop another segment; other segments are appended.
 * `.` and empty segments are no-ops. Excess `..` once the base is empty is also a no-op
 * (subsequent named segments still append). An empty `rel` returns the base unchanged.
 *
 * Mirrors the Rust `Path::resolve`, used by hang catalogs to express
 * cross-broadcast track references (a rendition's `broadcast` field).
 *
 * @example
 * ```typescript
 * Path.resolve(Path.from("a/b/c"), "./source");  // "a/b/source"
 * Path.resolve(Path.from("a/b"), ".");           // "a"
 * Path.resolve(Path.from("a/b/c"), "../source"); // "a/source"
 * ```
 */
export declare function resolve(base: Valid, rel: Relative): Valid;
/**
 * Resolve a relative path, returning `undefined` if it escapes above the root.
 *
 * Unlike {@link resolve}, this distinguishes a valid reference to the empty root
 * path from excess `..` segments. Use it for untrusted catalog references that
 * must not be clamped to the root.
 */
export declare function tryResolve(base: Valid, rel: Relative): Valid | undefined;
/**
 * Express `target` relative to `base`: the inverse of {@link resolve}.
 *
 * The result round-trips (`resolve(base, relative(target, base)) === target`) and never
 * walks above the root, so {@link tryResolve} accepts it too.
 *
 * A relative reference replaces the last segment of the base, matching relative URL
 * resolution, so a target nested under the base repeats the base's own last segment.
 *
 * The empty reference names the base itself, so that is what a self-reference returns.
 *
 * Returns `undefined` for a target no reference can name: a path segment may literally be
 * `.` or `..`, which resolution reads as navigation instead of as a name. Only the segments
 * past the shared prefix matter, since the rest are never emitted.
 *
 * Mirrors the Rust `Path::relative`, used to author the cross-broadcast track
 * references a hang catalog carries. Note the argument order: the target comes first,
 * the opposite of Node's `path.relative(from, to)`.
 *
 * @example
 * ```typescript
 * Path.relative(Path.from("a/b/c"), Path.from("a/b")); // "b/c"
 * Path.relative(Path.from("a/c"), Path.from("a/b"));   // "c"
 * Path.relative(Path.from("a"), Path.from("a/b"));     // "."
 * Path.relative(Path.from("a/b"), Path.from("a/b"));   // ""
 * Path.relative(Path.from("a/.."), Path.from("a/b"));  // undefined
 * ```
 */
export declare function relative(target: Valid, base: Valid): Relative | undefined;
/** Path patterns: grammar and algebra owned by `@moq/pattern`. */
export { compareSpecificity, InvalidPattern, Pattern, Patterns, type Segment, type Specificity, } from "@moq/pattern";
//# sourceMappingURL=path.d.ts.map