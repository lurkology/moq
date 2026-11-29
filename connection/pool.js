/**
 * A reconnecting, shareable connection: one origin and one reconnect loop per relay URL.
 *
 * @module
 */
import { Effect, Once, Signal } from "@moq/signals";
import * as Announce from "../announced.js";
import * as Origin from "../origin.js";
import * as Path from "../path.js";
import * as Time from "../time.js";
import { accept } from "./accept.js";
import { isWebTransportSupported } from "./browser.js";
import { certificateHash, connect, } from "./connect.js";
import { Reload } from "./reload.js";
/** How long an unreferenced shared connection lingers before it actually closes. */
const LINGER_MS = Time.Milli(2000);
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
export class Connection {
    /** Establish a one-shot session; a supplied transport belongs here, not in the reconnect loop. */
    static connect = connect;
    /** Accept a one-shot session on an already-open transport. */
    static accept = accept;
    /** SHA-256 of a certificate, for pinning via `webtransport.serverCertificateHashes`. */
    static certificateHash = certificateHash;
    /** Whether this runtime can connect with WebTransport. */
    static isWebTransportSupported = isWebTransportSupported;
    /** Relay URL to connect to; updating it reconnects to that URL. */
    url;
    /** Whether to hold a connection at all; clearing it releases this handle's share. */
    enabled;
    /** Current status of the connection. */
    status;
    /**
     * The failure that stopped retrying the current URL, or undefined while the loop is live.
     *
     * Set on an auth rejection or when a private retry window expires. Cleared when a new URL
     * or a disable/re-enable starts another sequence, not on a page hide/show.
     */
    error;
    /**
     * The wire transport the current session runs over, or undefined while disconnected.
     *
     * The session itself is deliberately not exposed: it is shared, so no handle may close
     * or reconfigure it, and everything else it offers is reachable through {@link origin}.
     */
    transport;
    /** The current connection's PROBE estimates, or undefined while disconnected. */
    probe;
    /**
     * The send-side bandwidth allocator for the current URL, or undefined
     * while disabled or URL-less.
     *
     * Every handle on this URL shares the same instance, so publishers reserve
     * against one registry. Borrowed, not owned: the type has no close, since
     * closing it would starve every other handle.
     */
    bandwidth;
    /**
     * The origin for the current URL, or undefined while disabled or URL-less.
     *
     * Publish into it or consume from it; a shared handle's origin is the same one every
     * other handle on this URL uses, and it spans the connection's reconnects. Borrowed,
     * not owned: the type has no close, since closing it would tear the origin down under
     * every other handle.
     */
    origin;
    /**
     * Settles once this handle is released via {@link close}: `null` on a clean close, or
     * the abort {@link Error}. Peek it synchronously (`undefined` while open), observe it
     * reactively, or `await` it. Attempt failures live on {@link error} instead.
     */
    get closed() {
        return this.#closed;
    }
    #closed = new Once();
    #status = new Signal("disconnected");
    #established = new Signal(undefined);
    #probe = new Signal(undefined);
    #origin = new Signal(undefined);
    #bandwidth = new Signal(undefined);
    #error = new Signal(undefined);
    #signals;
    /**
     * Take a handle on the connection for {@link ConnectionProps.url}.
     *
     * Dials immediately when a URL is given and `enabled` is not false; otherwise waits for
     * the signals to say go. The handle owns nothing but its own share: {@link close}
     * releases it, and the underlying connection and origin live for as long as any handle
     * (plus the linger window) wants them.
     */
    constructor(props) {
        refuse(props);
        this.#signals = new Effect();
        this.url = Signal.from(props?.url);
        this.enabled = Signal.from(props?.enabled ?? true);
        this.status = this.#status;
        this.error = this.#error;
        this.probe = this.#probe;
        this.origin = this.#origin;
        this.bandwidth = this.#bandwidth;
        this.transport = this.#signals.computed((effect) => effect.get(this.#established)?.transport);
        const linger = props?.linger;
        // Key on the serialized URL: URL objects use identity equality, and an equivalent
        // instance must not release and redial.
        const href = this.#signals.computed((effect) => effect.get(this.url)?.href);
        if (props && (props.share === false || requiresPrivate(props))) {
            this.#runPrivate(props, href);
            return;
        }
        this.#signals.run((effect) => {
            if (!effect.get(this.enabled))
                return;
            const key = effect.get(href);
            if (!key)
                return;
            const lease = acquire(key, linger);
            effect.cleanup(lease.release);
            effect.set(this.#origin, lease.origin, undefined);
            effect.set(this.#bandwidth, lease.connection.bandwidth, undefined);
            // Proxy the shared loop's outputs, so this handle reads like its own connection.
            effect.run((nested) => nested.set(this.#status, nested.get(lease.connection.status), "disconnected"));
            effect.run((nested) => nested.set(this.#established, nested.get(lease.connection.established), undefined));
            effect.run((nested) => nested.set(this.#probe, nested.get(lease.connection.probe), undefined));
            effect.run((nested) => nested.set(this.#error, nested.get(lease.connection.error), undefined));
        });
    }
    #runPrivate(props, href) {
        const owned = props.consume === undefined;
        const origin = props.consume ?? new Origin.Producer();
        if (owned)
            this.#signals.cleanup(() => origin.close());
        const loop = new Reload({
            url: this.url,
            enabled: this.enabled,
            publish: props.publish ?? (owned ? origin.consume() : undefined),
            consume: origin,
            webtransport: props.webtransport,
            websocket: props.websocket,
            discovery: props.discovery,
            // A handle nobody watches wants unlimited retries; an auth rejection still
            // stops this URL, and a new one starts another sequence.
            delay: { timeout: Time.Milli(0), ...props.delay },
            goaway: props.goaway,
        });
        this.#signals.cleanup(() => loop.close());
        this.#signals.run((effect) => {
            if (!effect.get(this.enabled) || !effect.get(href))
                return;
            effect.set(this.#origin, origin, undefined);
            effect.set(this.#bandwidth, loop.bandwidth, undefined);
        });
        this.#signals.run((effect) => effect.set(this.#status, effect.get(loop.status), "disconnected"));
        this.#signals.run((effect) => effect.set(this.#established, effect.get(loop.established), undefined));
        this.#signals.run((effect) => effect.set(this.#probe, effect.get(loop.probe), undefined));
        this.#signals.run((effect) => effect.set(this.#error, effect.get(loop.error), undefined));
    }
    /**
     * Subscribe to broadcast announcements matching `scope`, spanning reconnects
     * and URL switches: a switch retracts everything from
     * the old relay's origin, then the new one's arrivals stream in.
     */
    announced(scope = Path.Pattern.all(), options) {
        const producer = new Announce.Producer();
        const consumer = producer.consume();
        // Closing the consumer closes the shared state, so stop appending after that.
        let closed = false;
        void consumer.closed.then(() => {
            closed = true;
        });
        // A child of this handle's scope rather than a standalone Effect it merely cleans up
        // after: the disposer run() hands back also drops itself from the parent, so opening
        // and closing announcement streams repeatedly does not pile up dead pumps that live
        // until the whole handle closes.
        const stop = this.#signals.run((effect) => {
            const origin = effect.get(this.#origin);
            if (!origin)
                return;
            const upstream = origin.announced(scope, options);
            effect.cleanup(() => upstream.close());
            // Track what this origin announced so a URL switch retracts it; the last
            // event rides along for the retraction.
            const active = new Map();
            effect.spawn(async () => {
                try {
                    for (;;) {
                        const entry = await effect.race(upstream.next());
                        if (!entry)
                            break;
                        if (Announce.isActive(entry.kind))
                            active.set(entry.prefix, entry);
                        else
                            active.delete(entry.prefix);
                        producer.append(entry);
                    }
                }
                finally {
                    if (!closed) {
                        for (const entry of active.values()) {
                            producer.append({ ...entry, kind: "retracted" });
                        }
                    }
                }
            });
        });
        void consumer.closed.then(stop);
        return consumer;
    }
    /** Snapshot the live connection's transport counters, or undefined while disconnected. */
    async stats() {
        return this.#established.peek()?.stats();
    }
    /**
     * Release this handle. The shared connection closes once its last handle is gone and
     * the linger window passes; other handles on the URL are unaffected. Idempotent.
     */
    close(abort) {
        this.#signals.close();
        if (this.#closed.peek() === undefined)
            this.#closed.set(abort ?? null);
    }
}
/** Throw if `props` cannot be honored, rather than silently dropping them. */
function refuse(props) {
    if (!props)
        return;
    const extra = props;
    if (extra.transport) {
        throw new Error("a supplied transport cannot reconnect; call Connection.connect() instead");
    }
    if (extra.signal) {
        throw new Error("a Connection owns its abort signal; do not pass one");
    }
    if (props.share !== true || !requiresPrivate(props))
        return;
    if (props.publish || props.consume) {
        throw new Error("caller-owned origins cannot be shared; pass share: false");
    }
    const hashes = props.webtransport?.serverCertificateHashes?.length ?? 0;
    if (props.webtransport?.serverCertificate !== undefined || hashes > 0) {
        throw new Error("a pinned certificate cannot be shared; pass share: false");
    }
    if (props.webtransport !== undefined) {
        throw new Error("webtransport options cannot be shared; pass share: false");
    }
    if (props.websocket !== undefined) {
        throw new Error("websocket options cannot be shared; pass share: false");
    }
    if (props.discovery !== undefined) {
        throw new Error("discovery cannot be shared; pass share: false");
    }
    if (props.delay !== undefined) {
        throw new Error("delay cannot be shared; pass share: false");
    }
    if (props.goaway !== undefined) {
        throw new Error("goaway cannot be shared; pass share: false");
    }
}
/** Options tied to one handle cannot be represented by a URL-keyed shared entry. */
function requiresPrivate(props) {
    return (props.webtransport !== undefined ||
        props.websocket !== undefined ||
        props.discovery !== undefined ||
        props.delay !== undefined ||
        props.goaway !== undefined ||
        props.publish !== undefined ||
        props.consume !== undefined);
}
/** The process-wide pool backing {@link Connection}. */
const pool = new Map();
/** Take a reference on the shared entry for `key`, creating it on first use. */
function acquire(key, linger) {
    let entry = pool.get(key);
    if (!entry) {
        const origin = new Origin.Producer();
        const connection = new Reload({
            url: new URL(key),
            enabled: true,
            publish: origin.consume(),
            consume: origin,
            // Nobody observes a shared loop's `closed`, so giving up would strand every handle
            // on this URL offline until the page reloads. Retry for as long as the entry lives
            // instead; an auth rejection still stops this URL, and evicts below.
            delay: { timeout: Time.Milli(0) },
        });
        const created = { key, origin, connection, refs: 0, linger: linger ?? LINGER_MS };
        // The loop only stops on a peer saying these credentials will never work, or on a
        // GOAWAY redirect it refused. Drop the entry so a later handle dials fresh rather
        // than joining a loop that has stopped; handles already on it keep it until they
        // release.
        connection.error.subscribe((err) => {
            if (err !== undefined && pool.get(created.key) === created)
                pool.delete(created.key);
        });
        // An accepted redirect moves the entry to the URL it now dials, so a later handle
        // configured with that URL shares it, and one asking for the old URL dials fresh.
        // A live entry already at the target wins: this one leaves the pool and serves only
        // the handles it has until they release it.
        connection.redirect.subscribe((redirect) => {
            if (!redirect || redirect.href === created.key)
                return;
            if (pool.get(created.key) === created)
                pool.delete(created.key);
            created.key = redirect.href;
            if (!pool.has(created.key))
                pool.set(created.key, created);
        });
        entry = created;
        pool.set(key, created);
    }
    const taken = entry;
    taken.linger = Time.Milli(Math.max(taken.linger, linger ?? LINGER_MS));
    taken.refs += 1;
    if (taken.timer !== undefined) {
        clearTimeout(taken.timer);
        taken.timer = undefined;
    }
    let released = false;
    return {
        ...taken,
        release: () => {
            if (released)
                return;
            released = true;
            taken.refs -= 1;
            if (taken.refs > 0)
                return;
            taken.timer = setTimeout(() => {
                if (pool.get(taken.key) === taken)
                    pool.delete(taken.key);
                taken.connection.close();
                taken.origin.close();
            }, taken.linger);
            // Don't hold a Node process open for a connection nobody is using.
            taken.timer.unref?.();
        },
    };
}
/**
 * Close every shared connection immediately, so the next handle dials fresh.
 *
 * Exists for tests, which otherwise share connections across cases.
 *
 * @internal
 */
export function resetShared() {
    const entries = [...pool.values()];
    pool.clear();
    for (const entry of entries) {
        if (entry.timer !== undefined)
            clearTimeout(entry.timer);
        entry.connection.close();
        entry.origin.close();
    }
}
//# sourceMappingURL=pool.js.map