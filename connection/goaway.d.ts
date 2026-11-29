import * as Time from "../time.ts";
/** A peer's GOAWAY as a session received it. */
export interface Drain {
    /** Where to reconnect, including any credentials it needs. Empty means the same endpoint. */
    readonly uri: string;
    /** When the peer force-closes the session. Undefined when the wire carried none. */
    readonly timeout?: Time.Milli;
}
/**
 * What to do with the URI a peer names in its GOAWAY.
 *
 * - `same-host` (the default) follows it only onto the host already dialed, so a peer can move
 *   the connection between ports or schemes but not to another host.
 * - `follow` also lets the peer name the host. The name is dialed as written, so only use it
 *   with a relay trusted not to point the connection into the local network.
 * - `ignore` reconnects to the current URL whatever the peer names.
 *
 * A malformed or refused URI ends the connection with {@link RefusedRedirect}.
 */
export type Redirect = "follow" | "same-host" | "ignore";
/** How a reconnecting connection reacts to a peer's GOAWAY. */
export interface GoawayProps {
    /** What to do with the URI the peer names (default: `same-host`). */
    redirect?: Redirect;
    /**
     * How long the old session keeps serving after the GOAWAY while the replacement dials
     * (default: 10000ms). A cap: a shorter deadline from the peer wins, a longer one does not
     * extend it.
     */
    handover?: Time.Milli;
}
/** The handover cap when the caller names none. */
export declare const DEFAULT_HANDOVER: Time.Milli;
//# sourceMappingURL=goaway.d.ts.map