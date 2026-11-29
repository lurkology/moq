import { type Getter } from "@moq/signals";
import type * as announce from "../announced.ts";
import type { Established } from "../connection/established.ts";
import { type Probe, type Stats } from "../connection/stats.ts";
import { type Transport } from "../connection/transport.ts";
import type * as Path from "../path.ts";
/**
 * Represents a connection to a MoQ server using moq-transport protocol.
 *
 * @public
 */
export declare class Connection implements Established {
    #private;
    readonly url: URL;
    readonly version: string;
    readonly transport: Transport;
    /** Whether the relay supports broadcast discovery; see {@link Established.discovery}. */
    readonly discovery: boolean;
    /** moq-transport has no PROBE, so this stays empty; see {@link Established.probe}. */
    readonly probe: Getter<Probe>;
    /** Snapshot the transport's counters; see {@link Established.stats}. */
    stats(): Promise<Stats>;
    /**
     * Closes the connection.
     */
    close(): void;
    /** Gets an announced reader for `scope`; see {@link Established.announced}. */
    announced(scope?: Path.Pattern, options?: announce.Options): announce.Consumer;
    /** Resolves when the session closes, decoding the peer's close code; see {@link Established.closed}. */
    get closed(): Promise<Error | null>;
}
//# sourceMappingURL=connection.d.ts.map