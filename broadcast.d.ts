import * as Catalog from "@moq/hang/catalog";
import type * as Moq from "@moq/net";
import { Path } from "@moq/net";
import { Effect, type Getter, type Inputs, type Readonlys, Signal } from "@moq/signals";
/** How long the catalog outlives a broadcast that was withdrawn, for one announced again at once. */
export declare const WITHDRAWN_GRACE = 5000;
export declare const CATALOG_FORMATS: readonly ["hang", "msf", "hangz", "manual"];
export type CatalogFormat = (typeof CATALOG_FORMATS)[number];
type Status = "offline" | "loading" | "live";
export type BroadcastInput = {
    origin: Getter<Moq.Origin.Table | undefined>;
    enabled: Getter<boolean>;
    name: Getter<Moq.Path.Valid>;
    announced: Getter<boolean>;
    catalogFormat: Getter<CatalogFormat | undefined>;
    catalog: Getter<Catalog.Root | undefined>;
};
type BroadcastOutput = {
    status: Signal<Status>;
    active: Signal<Moq.Broadcast.Consumer | undefined>;
    catalog: Signal<Catalog.Root | undefined>;
};
export declare class Broadcast {
    #private;
    readonly in: Readonlys<BroadcastInput>;
    readonly out: Readonlys<BroadcastOutput>;
    constructor(props?: Inputs<BroadcastInput>);
    /**
     * Resolve the `Moq.Broadcast.Consumer` that publishes a given track.
     *
     * If `rel` is set (a rendition's catalog `broadcast` field), treat it as a path
     * relative to this broadcast's name and consume the resolved broadcast on the same
     * connection. Otherwise return the catalog's own active broadcast.
     *
     * Returns `undefined` for a reference that walks above the root: hang requires such a
     * rendition to be ignored, since clamping at the root would point it at an unrelated
     * broadcast.
     *
     * The consumer is scoped to the caller's `effect` (closed on its next run), so a
     * reference resolves lazily and reacts to `enabled` / connection / announcement
     * changes exactly like the catalog broadcast.
     */
    relativeBroadcast(effect: Effect, rel: Path.Relative | undefined): Moq.Broadcast.Consumer | undefined;
    close(): void;
}
export {};
//# sourceMappingURL=broadcast.d.ts.map