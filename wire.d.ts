/**
 * Package-private capabilities used by the protocol implementations.
 *
 * Public handles register their wire view when they are constructed. Keeping the view in a
 * WeakMap means applications cannot call transport-facing operations on the handles they own,
 * while the protocol layers still share one implementation.
 *
 * @module
 */
import type { Dispose, GetPromise, Getter } from "@moq/signals";
import type * as broadcast from "./broadcast.ts";
import type { Drain } from "./connection/goaway.ts";
import type { Consumer as GroupConsumer } from "./group.ts";
import type { Route } from "./hop.ts";
import type * as origin from "./origin.ts";
import type * as Path from "./path.ts";
import type * as track from "./track.ts";
/** The protocol-facing operations behind a broadcast handle. */
export interface Broadcast {
    subscribe(name: string, options?: track.Subscription): track.Subscriber;
    resolveTrackInfo(name: string): Promise<track.Info>;
    fetchGroup(name: string, sequence: number, options?: track.FetchGroupOptions): Promise<GroupConsumer>;
    requested(): Promise<track.Request | undefined>;
}
/** The protocol-facing operations behind an origin producer. */
export interface OriginProducer {
    /** Minimal root-relative namespace prefixes that cover this origin scope. */
    interests(): readonly Path.Valid[];
    /** Whether an advertised prefix overlaps the handle's allowed paths. */
    accepts(prefix: Path.Valid): boolean;
    receive(prefix: Path.Valid, route?: Route | {
        hops?: Route["hops"];
        cost?: Route["cost"] | bigint;
    }): origin.Dynamic;
    attach(discovery: boolean): Dispose;
    expect(): Dispose;
    readonly requests: Getter<ReadonlyMap<Path.Valid, origin.RequestSlot> | undefined>;
    changed(): Promise<unknown>;
    answer(path: Path.Valid, front: broadcast.Consumer): Dispose | undefined;
    routes(path: Path.Valid): boolean;
}
/** The protocol-facing operations behind an origin consumer. */
export interface OriginConsumer {
    routes(path: Path.Valid): boolean;
    readonly broadcasts: Getter<ReadonlyMap<Path.Valid, broadcast.Consumer> | undefined>;
    readonly advertised: Getter<Advertisements | undefined>;
    /** The announced local broadcast at `path`, when it is the route peers are offered there. */
    local(path: Path.Valid): broadcast.Consumer | undefined;
    demand(path: Path.Valid): Promise<broadcast.Consumer | undefined>;
}
/** One originated advertisement exposed to the publishing wire. */
export interface Advertised {
    readonly identity: object;
    readonly route: Route;
    /** The paths a scoped route may serve beneath its prefix, relative like its key; unset for the whole subtree. */
    readonly claim?: Path.Patterns;
}
/**
 * Every originated advertisement per prefix, most preferred first. A reader takes the first
 * one its scope admits, so a cheaper route it cannot use never hides one it can.
 */
export type Advertisements = ReadonlyMap<Path.Valid, readonly Advertised[]>;
/** The protocol-facing operations behind an established session. */
export interface Established {
    consume(path: Path.Valid): broadcast.Consumer;
    /** Settles with the peer's GOAWAY; the session keeps serving until it closes. */
    readonly goaway: GetPromise<Drain>;
}
type View = Broadcast | OriginProducer | OriginConsumer | Established;
/** Register the package-private view for a handle. */
export declare function registerWire(handle: object, view: View): void;
/** Replace selected operations on a broadcast's package-private view. */
export declare function overrideBroadcastWire(handle: broadcast.Consumer, overrides: Partial<Pick<Broadcast, "resolveTrackInfo" | "fetchGroup">>): void;
export declare function wireOf(handle: broadcast.Producer | broadcast.Consumer): Broadcast;
export declare function wireOf(handle: origin.Producer): OriginProducer;
export declare function wireOf(handle: origin.Consumer): OriginConsumer;
export declare function wireOf(handle: import("./connection/established.ts").Established): Established;
/** Install the private Track.Consumer constructor. */
export declare function registerTrackConsumer(factory: (name: string, source: Broadcast) => track.Consumer): void;
/** Create a track handle backed by a broadcast's private wire view. */
export declare function trackOf(name: string, source: broadcast.Producer | broadcast.Consumer): track.Consumer;
export {};
//# sourceMappingURL=wire.d.ts.map