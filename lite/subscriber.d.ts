import * as announce from "../announced.ts";
import * as broadcast from "../broadcast.ts";
import * as netGroup from "../group.ts";
import { type Hop } from "../hop.ts";
import * as Path from "../path.ts";
import type * as track from "../track.ts";
import { Version } from "./version.ts";
export declare class Subscriber {
    #private;
    readonly version: Version;
    readonly hop: Hop;
    /**
     * Subscribe to broadcast announcements matching `scope`. Paths are relative
     * to the session, not the scope.
     *
     * Reflected announces (those whose hop chain already includes this
     * connection) are always dropped: moq-lite-06 has none to keep, and older
     * versions stay consistent with that.
     *
     * Hidden routes (a `.`-prefixed segment below the scope's head) are left out unless
     * `options.hidden` opts in. The opt-in rides the request on lite-07+; an older peer
     * never hides anything, so the rule is also applied here.
     */
    announced(scope?: Path.Pattern, options?: announce.Options): announce.Consumer;
    /**
     * Consumes a broadcast from the connection.
     *
     * Deduplicated per path: repeat calls for the same still-live path share one reference-counted
     * broadcast (and one upstream subscription). The shared broadcast closes once every caller has
     * closed its handle, so callers close normally.
     *
     * @param name - The name of the broadcast to consume
     * @returns A Broadcast instance
     */
    consume(path: Path.Valid): broadcast.Consumer;
    resolveTrackInfo(broadcast: Path.Valid, track: string): Promise<track.Info>;
    fetchGroup(broadcast: Path.Valid, track: string, sequence: number, options?: track.FetchGroupOptions): Promise<netGroup.Consumer>;
    private runResponses;
    runProbe(): Promise<void>;
    /**
     * Ends every subscribed track: cleanly for a deliberate close, or with `err` when the
     * session died, since those tracks were cut off rather than ended.
     */
    close(err?: Error): void;
}
//# sourceMappingURL=subscriber.d.ts.map