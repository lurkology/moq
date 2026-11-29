/**
 * A reconnecting, shareable connection: one origin and one reconnect loop per relay URL.
 *
 * @module
 */
import { type GetPromise, type Getter, Signal } from "@moq/signals";
import * as Announce from "../announced.ts";
import type { Handle } from "../bandwidth.ts";
import * as Origin from "../origin.ts";
import * as Path from "../path.ts";
import * as Time from "../time.ts";
import { type AcceptProps as AcceptPropsType, accept } from "./accept.ts";
import { isWebTransportSupported } from "./browser.ts";
import { type CertificateHash as CertificateHashType, type ConnectProps as ConnectPropsType, certificateHash, connect, type WebSocketProps as WebSocketPropsType, type WebTransportProps as WebTransportPropsType } from "./connect.ts";
import type { Established as EstablishedType } from "./established.ts";
import type { GoawayProps, Redirect as RedirectType } from "./goaway.ts";
import { type ReloadDelay, type ReloadStatus } from "./reload.ts";
import type { Probe as ProbeType, Stats as StatsType } from "./stats.ts";
import type { Transport as TransportType } from "./transport.ts";
/** Options for {@link Connection}. */
export interface ConnectionProps {
    /** The relay to connect to; pass a `Signal` to switch relays live. */
    url?: URL | Signal<URL | undefined>;
    /** Whether to connect at all (default: true); pass a `Signal` to toggle live. */
    enabled?: boolean | Signal<boolean>;
    /**
     * How long the underlying connection outlives its last handle (default: 2000ms).
     *
     * The window is what makes moving an element around the DOM free: the connection and
     * everything it discovered are still warm when the new owner asks for them. The longest
     * linger requested by any handle sharing the connection wins.
     */
    linger?: Time.Milli;
    /**
     * Share a pooled transport keyed on the URL. By default, options specific to this
     * handle use a private reconnect loop; otherwise connections share by URL.
     * Explicit `true` refuses options a pool cannot honor.
     */
    share?: boolean;
    /** WebTransport options applied to each connection attempt (not reactive). */
    webtransport?: WebTransportPropsType;
    /** WebSocket fallback options applied to each connection attempt (not reactive). */
    websocket?: WebSocketPropsType;
    /** Whether the relay supports broadcast discovery. */
    discovery?: boolean;
    /** The origin whose broadcasts are served, spanning reconnects. Implies a private loop. */
    publish?: Origin.Consumer;
    /** The origin fed with the peer's announced broadcasts, spanning reconnects. Implies a private loop. */
    consume?: Origin.Producer;
    /** Backoff settings for the reconnect loop; an unset field uses its default. */
    delay?: ReloadDelay;
    /**
     * How to react to the relay's GOAWAY; an unset field uses its default. Every connection
     * migrates on GOAWAY, dialing the replacement while the old session finishes its groups.
     * This only tunes where it may go and for how long the old session serves.
     */
    goaway?: GoawayProps;
    /** A Connection owns the abort signal for each connection attempt. */
    signal?: never;
    /** A one-shot transport cannot be reused by the reconnect loop; call {@link Connection.connect} instead. */
    transport?: never;
}
/**
 * A cloneable handle on a MoQ connection: `new Connection({ url })` reconnects and, by
 * default, shares one origin and one reconnect loop with every other handle on that URL.
 *
 * The shared {@link origin} is wired to both directions. Everything the relay announces
 * lands in it, a publish into it is announced to the relay, and a page that publishes and
 * watches the same path resolves it locally with no round trip.
 *
 * {@link close} releases this handle; the connection survives its last handle by a short
 * linger window (see {@link ConnectionProps.linger}), so a component torn down and rebuilt
 * reuses the warm connection instead of redialing.
 *
 * The loop reconnects for as long as a handle holds it, so an outage of any length recovers
 * on its own. An auth rejection stops retrying those credentials and retires the shared
 * connection so the next handle dials fresh; a new URL on this handle starts another
 * sequence. {@link closed} settles only when this handle is released.
 *
 * A relay's GOAWAY migrates rather than drops: the replacement dials at once while the old
 * session finishes its groups, and the handle and its origin carry across. A redirect the
 * {@link ConnectionProps.goaway} policy refuses stops the loop like an auth rejection does.
 *
 * Options the pool cannot honor (transport options, discovery, delay, goaway, a pinned
 * certificate, caller-owned origins) use a private loop. An explicit `share: true`
 * refuses them. A supplied transport cannot reconnect at all; pass it to {@link Connection.connect}
 * instead.
 *
 * @public
 */
export declare class Connection {
    #private;
    /** Establish a one-shot session; a supplied transport belongs here, not in the reconnect loop. */
    static readonly connect: typeof connect;
    /** Accept a one-shot session on an already-open transport. */
    static readonly accept: typeof accept;
    /** SHA-256 of a certificate, for pinning via `webtransport.serverCertificateHashes`. */
    static readonly certificateHash: typeof certificateHash;
    /** Whether this runtime can connect with WebTransport. */
    static readonly isWebTransportSupported: typeof isWebTransportSupported;
    /** Relay URL to connect to; updating it reconnects to that URL. */
    url: Signal<URL | undefined>;
    /** Whether to hold a connection at all; clearing it releases this handle's share. */
    enabled: Signal<boolean>;
    /** Current status of the connection. */
    readonly status: Getter<ReloadStatus>;
    /**
     * The failure that stopped retrying the current URL, or undefined while the loop is live.
     *
     * Set on an auth rejection or when a private retry window expires. Cleared when a new URL
     * or a disable/re-enable starts another sequence, not on a page hide/show.
     */
    readonly error: Getter<Error | undefined>;
    /**
     * The wire transport the current session runs over, or undefined while disconnected.
     *
     * The session itself is deliberately not exposed: it is shared, so no handle may close
     * or reconfigure it, and everything else it offers is reachable through {@link origin}.
     */
    readonly transport: Getter<TransportType | undefined>;
    /** The current connection's PROBE estimates, or undefined while disconnected. */
    readonly probe: Getter<ProbeType | undefined>;
    /**
     * The send-side bandwidth allocator for the current URL, or undefined
     * while disabled or URL-less.
     *
     * Every handle on this URL shares the same instance, so publishers reserve
     * against one registry. Borrowed, not owned: the type has no close, since
     * closing it would starve every other handle.
     */
    readonly bandwidth: Getter<Handle | undefined>;
    /**
     * The origin for the current URL, or undefined while disabled or URL-less.
     *
     * Publish into it or consume from it; a shared handle's origin is the same one every
     * other handle on this URL uses, and it spans the connection's reconnects. Borrowed,
     * not owned: the type has no close, since closing it would tear the origin down under
     * every other handle.
     */
    readonly origin: Getter<Origin.Table | undefined>;
    /**
     * Settles once this handle is released via {@link close}: `null` on a clean close, or
     * the abort {@link Error}. Peek it synchronously (`undefined` while open), observe it
     * reactively, or `await` it. Attempt failures live on {@link error} instead.
     */
    get closed(): GetPromise<Error | null>;
    /**
     * Take a handle on the connection for {@link ConnectionProps.url}.
     *
     * Dials immediately when a URL is given and `enabled` is not false; otherwise waits for
     * the signals to say go. The handle owns nothing but its own share: {@link close}
     * releases it, and the underlying connection and origin live for as long as any handle
     * (plus the linger window) wants them.
     */
    constructor(props?: ConnectionProps);
    /**
     * Subscribe to broadcast announcements matching `scope`, spanning reconnects
     * and URL switches: a switch retracts everything from
     * the old relay's origin, then the new one's arrivals stream in.
     */
    announced(scope?: Path.Pattern, options?: Announce.Options): Announce.Consumer;
    /** Snapshot the live connection's transport counters, or undefined while disconnected. */
    stats(): Promise<StatsType | undefined>;
    /**
     * Release this handle. The shared connection closes once its last handle is gone and
     * the linger window passes; other handles on the URL are unaffected. Idempotent.
     */
    close(abort?: Error): void;
}
/** Types on {@link Connection}: the handle is the class, these are its associated types. */
export declare namespace Connection {
    /** Options for {@link Connection}. */
    type Props = ConnectionProps;
    /** Options for {@link Connection.connect}. */
    type ConnectProps = ConnectPropsType;
    /** Options for {@link Connection.accept}. */
    type AcceptProps = AcceptPropsType;
    /** Backoff settings for a private reconnect loop. */
    type Backoff = ReloadDelay;
    /** How a connection reacts to the relay's GOAWAY. */
    type Goaway = GoawayProps;
    /** What to do with the URI a relay names in its GOAWAY. */
    type Redirect = RedirectType;
    /** Current state of a {@link Connection}. */
    type Status = ReloadStatus;
    /** The current connection's PROBE estimates. */
    type Probe = ProbeType;
    /** A point-in-time snapshot of the transport's counters. */
    type Stats = StatsType;
    /** The wire transport a session runs over. */
    type Transport = TransportType;
    /** Tuning for the WebSocket fallback. */
    type WebSocketProps = WebSocketPropsType;
    /** WebTransport options, including friendlier certificate pinning. */
    type WebTransportProps = WebTransportPropsType;
    /** A server certificate hash used to pin a self-signed server. */
    type CertificateHash = CertificateHashType;
    /** An established one-shot session. */
    type Established = EstablishedType;
}
//# sourceMappingURL=pool.d.ts.map