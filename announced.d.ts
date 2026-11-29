/**
 * Broadcast announcement streams: which broadcast paths are available under a scope.
 *
 * @module
 */
import { type GetPromise } from "@moq/signals";
import type { Route } from "./hop.js";
import type * as Path from "./path.js";
/**
 * What an {@link Update} reports about its prefix.
 *
 * @public
 */
export type Kind = "announced" | "updated" | "retracted";
/**
 * A route announcement, update, or retraction.
 *
 * An announcement is always a prefix, never a broadcast: a route claims that
 * {@link prefix} and every path beneath it can be served. By convention a publisher
 * announces each broadcast's exact path, so enumerating routes enumerates broadcasts;
 * resolve one with the origin's `request(path)`. Narrow with a {@link Path.Pattern}
 * locally to follow a subset.
 *
 * @public
 */
export interface Update {
    /**
     * The prefix the route covers, relative to the origin (for a session, its URL path).
     */
    prefix: Path.Valid;
    /** What the filter's wildcards stood for, when this prefix pins all of them. */
    captures: Path.Pattern[] | undefined;
    /** Whether the prefix was announced, re-priced, or retracted. */
    kind: Kind;
    /** Hops and cost of the route; on a retraction, its last advertised values. */
    route: Route;
}
/**
 * Options for an announcement stream.
 *
 * @public
 */
export interface Options {
    /**
     * Also report hidden routes: those with a path segment starting with `.` below the
     * scope's literal head. Hidden routes are left out by default, so a platform can add
     * `.`-named broadcasts (stats, internal routes) without them turning up in apps that
     * list everything. Subscribing to a hidden path by name works either way.
     */
    hidden?: boolean;
}
/** Whether a route covers the path after an update of this {@link Kind}. */
export declare function isActive(kind: Kind): boolean;
/**
 * The write side of an announcement stream.
 *
 * @public
 */
export declare class Producer {
    #private;
    /**
     * Settles once the stream closes: `null` on a clean close, or the abort {@link Error}.
     * Peek it synchronously (`undefined` while open), observe it reactively, or `await` it.
     */
    get closed(): GetPromise<Error | null>;
    /** A read handle for this announcement stream. */
    consume(): Consumer;
    /** Writes an announcement to the queue. */
    append(update: Update): void;
    /** Closes the writer. Idempotent. */
    close(abort?: Error): void;
}
/**
 * The read side of an announcement stream.
 *
 * Created internally: obtain one from {@link Producer.consume} or the connection's
 * `announced(scope)`.
 *
 * @public
 */
export declare class Consumer {
    #private;
    private constructor();
    /** Settles once the stream closes; see {@link Producer.closed}. */
    get closed(): GetPromise<Error | null>;
    /** The announcements as they arrive, until the stream closes. */
    [Symbol.asyncIterator](): AsyncGenerator<Update, void, undefined>;
    /** Returns the next announcement. */
    next(): Promise<Update | undefined>;
    /** Closes the reader. Idempotent. */
    close(abort?: Error): void;
}
//# sourceMappingURL=announced.d.ts.map