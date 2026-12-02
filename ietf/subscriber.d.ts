import * as announce from "../announced.ts";
import * as broadcast from "../broadcast.ts";
import * as Path from "../path.ts";
export declare class Subscriber {
    #private;
    /**
     * Gets an announced reader matching `scope`. Paths are relative to the session,
     * not the scope.
     *
     * The peer is asked with SUBSCRIBE_NAMESPACE regardless of what it declared, and an
     * unsolicited PUBLISH_NAMESPACE lands here too, so a peer that only tells and one
     * that only answers are both discovered.
     *
     * Hidden routes (a `.`-prefixed segment below the scope's head) are left out unless
     * `options.hidden` opts in. The opt-in rides the SUBSCRIBE_NAMESPACE when the peer
     * understands it (MoQ Hidden); the rule is also applied here, since an unsolicited
     * PUBLISH_NAMESPACE or a peer that never heard of it hides nothing.
     */
    announced(scope?: Path.Pattern, options?: announce.Options): announce.Consumer;
    /**
     * Consumes a broadcast from the connection.
     *
     * Deduplicated per path: repeat calls for the same still-live path share one reference-counted
     * broadcast (and one upstream subscription). The shared broadcast closes once every caller has
     * closed its handle, so callers close normally.
     */
    consume(path: Path.Valid): broadcast.Consumer;
}
//# sourceMappingURL=subscriber.d.ts.map