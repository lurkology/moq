import { type Getter } from "@moq/signals";
import type * as announce from "../announced.ts";
import type { Established } from "../connection/established.ts";
import { type Probe, type Stats } from "../connection/stats.ts";
import { type Transport } from "../connection/transport.ts";
import { type Hop } from "../hop.ts";
import type * as Path from "../path.ts";
import { type Role } from "./setup.ts";
/**
 * Represents a connection to a MoQ server.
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
    /** The peer's PROBE estimates; see {@link Established.probe}. */
    readonly probe: Getter<Probe>;
    /** Random per-connection Hop ID. Shared by Publisher (for outbound hop
     * chains) and Subscriber (available for optional self-filtering on announces). */
    readonly hop: Hop;
    /**
     * The {@link Role} the peer advertised in its SETUP, for a server deciding whether the
     * peer's authorization grants the direction it intends to use.
     *
     * `undefined` until the peer's SETUP arrives, and forever on pre-lite-05 versions, which
     * carry no in-band role. {@link Role.Both} is the absence of the parameter, so it is what
     * a peer reports when it declines to declare a direction, sends a value we don't
     * recognize, or is a server (which never sends one).
     */
    get peerRole(): Getter<Role | undefined>;
    /**
     * Closes the connection.
     */
    close(): void;
    announced(scope?: Path.Pattern, options?: announce.Options): announce.Consumer;
    /** Snapshot the transport's counters; see {@link Established.stats}. */
    stats(): Promise<Stats>;
    /** Resolves when the session closes, decoding the peer's close code; see {@link Established.closed}. */
    get closed(): Promise<Error | null>;
}
//# sourceMappingURL=connection.d.ts.map