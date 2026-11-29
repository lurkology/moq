/**
 * A broadcast routing table, independent of any connection.
 *
 * Publish broadcasts into an origin and hand the origin to one or more connections to
 * serve them; the broadcasts outlive any single session. Hand the same (or another)
 * origin to a connection's `consume` option and the peer's announced routes appear
 * in the table too: each route covers a path prefix, and a request for a path under
 * it resolves through the session that announced it. Mirrors the `origin` module in
 * `rs/moq-net`.
 *
 * @module
 */
import { type GetPromise, type Getter } from "@moq/signals";
import * as announce from "./announced.ts";
import * as broadcast from "./broadcast.ts";
import { Route } from "./hop.ts";
import * as Path from "./path.ts";
export type { Cost, Hop, Route } from "./hop.ts";
export { isAnonymous } from "./hop.ts";
/**
 * A non-owning handle on an origin: publish into it and read it, without its lifecycle.
 *
 * What a shared connection lends out. {@link Producer} implements it, so code that is
 * handed an origin rather than owning one should accept this type: closing the origin
 * stays the owner's alone, and a borrower cannot express it.
 *
 * @public
 */
export interface Table {
    /** Settles once the origin closes; see {@link Producer.closed}. */
    readonly closed: GetPromise<Error | null>;
    /** Whether every attached session announces into the table; see {@link Consumer.discovery}. */
    readonly discovery: Getter<boolean | undefined>;
    /** Create an unannounced broadcast at `path`; see {@link Producer.createBroadcast}. */
    createBroadcast(path: Path.Valid): broadcast.Producer;
    /** Resolve `path`, optionally waiting for an announcement; see {@link Consumer.request}. */
    request(path: Path.Valid, options?: RequestOptions): Requesting;
    /** The available announcements under `scope`, as a live map; see {@link Consumer.broadcasts}. */
    broadcasts(scope?: Path.Pattern, options?: announce.Options): Getter<ReadonlyMap<Path.Valid, Route>>;
    /** The available broadcasts under `scope`, as a live stream; see {@link Consumer.announced}. */
    announced(scope?: Path.Pattern, options?: announce.Options): announce.Consumer;
    /** Advertise a prefix and serve requests under it; see {@link Producer.dynamic}. */
    dynamic(prefix: Path.Valid, route?: Route | {
        hops?: Route["hops"];
        cost?: Route["cost"] | bigint;
    }): Dynamic;
}
/** Options for resolving a broadcast path. */
export interface RequestOptions {
    /** Wait for a routed announcement when discovery is supported; otherwise subscribe blindly. */
    announced?: boolean;
}
/**
 * The write side of an origin: create broadcasts by path and advertise them.
 *
 * Independent of any connection. A connection given this origin (via its `publish` option)
 * announces and serves the table's originated advertisements for as long as the session
 * lasts; the broadcasts themselves live until their producer closes or {@link close} tears
 * the origin down. A reconnecting session re-announces the table on each attach, so
 * advertisements made while offline surface on the next connection.
 *
 * Create, attach {@link dynamic} for tracks served on demand, populate, then
 * {@link broadcast.Producer.announce}: an exact-path subscribe before the tracks exist is
 * refused, and nobody can see or reach a broadcast until it announces.
 *
 * @public
 */
export declare class Producer implements Table {
    #private;
    constructor();
    /** Narrow this handle to patterns beneath root, presenting paths relative to that root. */
    scope(root: Path.Valid, patterns: Path.Patterns): Producer;
    /**
     * Settles once the origin closes: `null` on a clean close, or the abort {@link Error}.
     * Peek it synchronously (`undefined` while open), observe it reactively, or `await` it.
     */
    get closed(): GetPromise<Error | null>;
    /**
     * Create a broadcast at `path`, returning its producer.
     *
     * The broadcast exists for nobody until {@link broadcast.Producer.announce}: announce
     * streams skip it and requests for its path find nothing, on this origin exactly as at
     * a peer. Announce once its tracks exist; {@link broadcast.Producer.unannounce}
     * withdraws it from everyone again.
     *
     * Close the producer to drop it. Creating a path again supersedes the previous
     * broadcast: the origin drops its handle on the old one, which closes it unless the
     * application still holds a consumer clone. An announced local broadcast competes with
     * a remote route at the same path on cost, winning ties.
     */
    createBroadcast(path: Path.Valid): broadcast.Producer;
    /**
     * Advertise `prefix` and serve the requests beneath it.
     *
     * A route is always a prefix: it claims `prefix` and every path beneath it (the
     * empty prefix claims every path). A service that only serves some of them
     * advertises the covering prefix and rejects the rest as they are requested;
     * consumers narrow with a {@link Path.Pattern} locally. The advertisement is
     * visible to {@link Consumer.announced} and forwarded by sessions for as long as
     * the returned {@link Dynamic} lives. A consumer resolving a path under it that
     * no announced local broadcast wins is handed to the handle as a {@link Request}.
     */
    dynamic(prefix: Path.Valid, route?: Route | {
        hops?: Route["hops"];
        cost?: Route["cost"] | bigint;
    }): Dynamic;
    /** A read handle for this origin, the side a connection's `publish` option borrows. */
    consume(): Consumer;
    /** Whether every attached session announces into the table; see {@link Consumer.discovery}. */
    get discovery(): Getter<boolean | undefined>;
    /** Resolve `path`, optionally waiting for an announcement; see {@link Consumer.request}. */
    request(path: Path.Valid, options?: RequestOptions): Requesting;
    /** The available announcements under `scope`, as a live map; see {@link Consumer.broadcasts}. */
    broadcasts(scope?: Path.Pattern, options?: announce.Options): Getter<ReadonlyMap<Path.Valid, Route>>;
    /** The available broadcasts under `scope`, as a live stream; see {@link Consumer.announced}. */
    announced(scope?: Path.Pattern, options?: announce.Options): announce.Consumer;
    /** Close the origin, every broadcast it still routes, and its announcement streams. Idempotent. */
    close(abort?: Error): void;
}
/**
 * An open request for a path nothing announced; see {@link Consumer.request}.
 *
 * @public
 */
export declare class Requesting {
    #private;
    /** The requested path. */
    readonly path: Path.Valid;
    /**
     * The resolved broadcast, or undefined while nothing provides the path.
     *
     * The table's route when it has one: a local publish (no round trip) or an announced
     * broadcast, swapping when a republish takes the path. Otherwise a session's blind
     * answer, which is assumed present rather than known live: a missing broadcast
     * surfaces as a reset on the first track subscription, not here. Drops back to
     * undefined when the providing route dies and resolves again when another appears.
     *
     * Yours for as long as the request is open: it is a handle of this request's own, so
     * closing it ends your view of the path rather than the route everyone else reads.
     * {@link close} releases whatever is current.
     */
    readonly active: Getter<broadcast.Consumer | undefined>;
    /**
     * Whether nothing can serve this path, as opposed to not having served it yet.
     *
     * True when the origin routes nothing here and nothing is prepared to answer: no session
     * attached and no connection reconnecting toward one. False whenever {@link active} is
     * set, and false while a connection is still coming up, so the ordinary page-load window
     * before the first handshake reads as pending rather than as a missing broadcast. Waiting
     * on this is futile by definition; wait for an announcement instead, via the origin's
     * `announced`. True once the request is refused.
     */
    readonly unroutable: Getter<boolean>;
    /**
     * Settles with the error a route's handler refused the path with, or `null` once you
     * {@link close} the request. A refusal is final: no other route is asked, and a fresh
     * request is needed to try again.
     */
    readonly closed: GetPromise<Error | null>;
    private constructor();
    /** Withdraw the request. The path stays routed for any other open request. Idempotent. */
    close(): void;
}
/**
 * The read side of an origin: resolve broadcasts by path and watch what is available.
 *
 * Obtain one from {@link Producer.consume}. Pass it to a connection's `publish` option to
 * serve the origin's local broadcasts to that peer; read it directly to consume anything
 * the origin routes, locally published or discovered by a session.
 *
 * @public
 */
export declare class Consumer {
    #private;
    private constructor();
    /** Settles once the origin closes; see {@link Producer.closed}. */
    get closed(): GetPromise<Error | null>;
    /**
     * Whether the announcement table sees everything the attached sessions can serve.
     *
     * Undefined while no session is attached (nothing is known yet), true when every attached
     * session announces into the table, and false as soon as one does not, where
     * {@link announced} cannot be complete and consumers should {@link request} paths instead
     * of waiting. One blind session among several is still false: the paths only it carries
     * never reach the table, so a consumer that trusted the gate would never see them.
     */
    get discovery(): Getter<boolean | undefined>;
    /**
     * Resolve `path`, optionally waiting for an announcement.
     *
     * The one way to consume by path. {@link Requesting.active} follows whatever the table
     * routes (an announced local publish, or any feeding session's announcement, swapping
     * on a republish or a retraction); when nothing does, the request stands and whichever
     * attached session answers first provides a blind subscription instead, re-answered
     * across reconnects.
     * With `announced: true`, an unrouted request waits while discovery is supported and
     * falls back to that blind behavior only when discovery is unavailable. Close the request
     * when done. On a closed origin it never resolves.
     *
     * With several sessions on one origin the first to answer wins, and it may be one that
     * does not carry the path. Nothing corrects that: a missing broadcast surfaces as a reset
     * on the first track and deliberately leaves the handle open, since the wire cannot tell
     * "not here" from "not yet" and a blind handle is expected to survive until a publisher
     * arrives. It matters only on an origin mixing sessions that announce with sessions that
     * cannot, where a path only the silent session carries may sit behind another session's
     * answer. Prefer {@link unroutable} and announcements over blind requests when the origin
     * feeds from more than one connection.
     */
    request(path: Path.Valid, options?: RequestOptions): Requesting;
    /**
     * The announced routes matching `scope`, as a live map from covered prefix to route.
     * Local broadcasts appear once announced; received and dynamic routes retain their
     * advertised prefixes. Reads are synchronous, and the getter needs no teardown.
     * Hidden routes are left out unless `options.hidden` opts in (see {@link announce.Options}).
     * Unscoped readers share one snapshot; each distinct scope filters the table on changes.
     */
    broadcasts(scope?: Path.Pattern, options?: announce.Options): Getter<ReadonlyMap<Path.Valid, Route>>;
    /**
     * The announced routes matching `scope`, as a live stream: every currently advertised
     * route arrives first as active, then additions and retractions as they happen.
     * Any pattern is accepted. A local broadcast appears once it announces, exactly as a
     * peer sees it. A dynamic or received route announces the prefix it covers when its
     * subtree overlaps the scope. The stream ends when the origin closes or the consumer is
     * closed. Hidden routes are left out unless `options.hidden` opts in (see {@link announce.Options}).
     */
    announced(scope?: Path.Pattern, options?: announce.Options): announce.Consumer;
}
/**
 * A served route from {@link Producer.dynamic}: advertises a prefix and answers the
 * requests beneath it.
 *
 * Drop it (or {@link close}) to retract the route and reject anything still waiting
 * with {@link StreamCode.NoCapacity}. {@link update} re-prices it in place.
 *
 * @public
 */
export declare class Dynamic {
    #private;
    /** The prefix this handle advertises. */
    readonly prefix: Path.Valid;
    private constructor();
    /** Re-price the route in place. The prefix is fixed at announce time. */
    update(route: Route | {
        hops?: Route["hops"];
        cost?: Route["cost"] | bigint;
    }): void;
    /** Retract the route and reject anything still waiting. Idempotent. */
    close(): void;
    /** Requests under this prefix, as they arrive, each to {@link Request.accept} or reject. */
    requested(): AsyncIterableIterator<Request>;
}
/**
 * A pending request for a broadcast to be served on demand.
 *
 * Yielded by {@link Dynamic.requested}. {@link accept} resolves it with a live
 * broadcast; {@link reject} resolves it with an error. Advancing the iterator or
 * closing it without either rejects the request.
 *
 * @public
 */
export declare class Request {
    #private;
    /** The path that was requested. */
    readonly path: Path.Valid;
    private constructor();
    /**
     * Accept the request, resolving every awaiting requester with `broadcast`.
     *
     * The caller keeps producing into `broadcast`; repeat requests for the path share
     * it for as long as it stays live.
     */
    accept(source: broadcast.Producer | broadcast.Consumer): void;
    /** Reject the request, resolving every awaiting requester with `err`. */
    reject(err: Error): void;
}
//# sourceMappingURL=origin.d.ts.map