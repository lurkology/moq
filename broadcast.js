/**
 * Broadcast role handles: a named collection of tracks produced by a publisher.
 *
 * @module
 */
import { Once, Signal } from "@moq/signals";
import { NotFound } from "./error.js";
import { Route } from "./hop.js";
import { hooks } from "./internal.js";
import * as Path from "./path.js";
import * as track from "./track.js";
import { untilAborted } from "./util/abort.js";
import { registerWire, trackOf } from "./wire.js";
let attachAnnouncer;
let stampProducer;
/** Reactive backing state shared by broadcast producers and consumers. */
class BroadcastState {
    requested = new Signal([]);
    pending = new Set();
    closed = new Once();
    tracks = new Map();
    sequences = new Map();
    // Live consumer handles sharing this state (see {@link Consumer.clone}). The broadcast
    // closes once the last one closes, so a shared consumer can be handed to several callers.
    consumers = 0;
}
function dequeueRequest(state) {
    const requested = state.requested.peek();
    requested.sort((a, b) => a.priority - b.priority);
    return requested.pop();
}
// Close the broadcast and reject any requests still pending in the queue, so a
// subscriber blocked on the track's info() or group reads is unblocked rather
// than left waiting on a producer that will never be served.
//
// Once.set throws on a second settle, and the producer and each consumer handle close
// independently, so this has to be idempotent.
function closeState(state, abort) {
    if (state.closed.peek() !== undefined)
        return;
    state.closed.set(abort ?? null);
    for (const request of state.pending)
        request.reject(abort);
    state.requested.mutate((requests) => {
        requests.length = 0;
    });
}
// `register` is set on the subscribing (consumer) side: the fresh producer is cached in
// `state.tracks` so repeat subscriptions to the same track fan out from one upstream subscription
// instead of opening a new one, mirroring the Rust `broadcast::Consumer::track` weak-dedup. The
// consumer wire watches the producer's demand ({@link track.Producer.used}) and tears the upstream
// down once its last subscriber leaves, closing the producer, which evicts the cache entry below.
// The publishing side leaves `register` false: `state.tracks` there holds only the tracks the app
// inserted, and a dynamic serve stays one request per peer subscription.
function subscribe(state, name, options = {}, register = false) {
    if (state.closed.peek() !== undefined) {
        throw new Error(`broadcast is closed: ${state.closed.peek()}`);
    }
    const existing = state.tracks.get(name);
    if (existing) {
        if (existing.closed.peek() === undefined)
            return existing.subscribe(options);
        state.tracks.delete(name);
    }
    const producer = new track.Producer(name);
    const subscriber = producer.subscribe(options);
    if (register) {
        state.tracks.set(name, producer);
        // Drop the cache entry once the upstream closes (the wire tears it down when its last
        // subscriber leaves), so a later subscribe re-opens it.
        void producer.closed.then(() => {
            if (state.tracks.get(name) === producer)
                state.tracks.delete(name);
        });
    }
    state.requested.mutate((requested) => {
        requested.push(hooks.makeRequest({ name, producer, sequences: state.sequences, pending: state.pending }));
    });
    return subscriber;
}
async function resolveTrackInfo(state, name) {
    const existing = state.tracks.get(name);
    if (existing && existing.closed.peek() === undefined) {
        return existing.info();
    }
    if (state.closed.peek() !== undefined) {
        return Promise.reject(new Error(`broadcast is closed: ${state.closed.peek()}`));
    }
    const producer = new track.Producer(name);
    state.requested.mutate((requested) => {
        requested.push(hooks.makeRequest({ name, producer, sequences: state.sequences, pending: state.pending }));
    });
    try {
        return await producer.info();
    }
    finally {
        producer.close();
    }
}
// Serve a group from the local retained window by subscribing and scanning to the
// requested sequence. The default for a produced broadcast; the consuming wire layer
// overrides it to fetch over the network (or to reject when the transport has no FETCH).
async function fetchGroup(state, name, sequence, options = {}) {
    options.signal?.throwIfAborted();
    const subscriber = subscribe(state, name, { priority: options.priority });
    hooks.exemptFetch(subscriber);
    try {
        for (;;) {
            const group = await untilAborted(subscriber.recvGroup(), options.signal);
            if (!group)
                throw new NotFound(`group ${sequence}`);
            if (group.sequence === sequence) {
                // Close the subscription when the returned group finishes, not now: an
                // in-progress group must keep receiving frames for its lifetime (mirrors
                // Rust poll_fetch). Also fires if the caller closes the group early.
                void group.closed.then(() => subscriber.close());
                return group;
            }
            group.close();
            if (group.sequence > sequence)
                throw new NotFound(`group ${sequence}`);
        }
    }
    catch (err) {
        subscriber.close();
        throw err;
    }
}
/**
 * The write side of a broadcast.
 *
 * @public
 */
export class Producer {
    #state = new BroadcastState();
    #announcer;
    #path = Path.empty();
    constructor() {
        registerWire(this, this.#wire(false));
    }
    static {
        attachAnnouncer = (producer, announcer) => {
            producer.#announcer = announcer;
        };
        hooks.attachAnnouncer = attachAnnouncer;
        stampProducer = (producer, path) => {
            producer.#path = path;
        };
    }
    /**
     * Settles once the broadcast closes: `null` on a clean close, or the abort {@link Error}.
     * Peek it synchronously (`undefined` while open), observe it reactively, or `await` it.
     */
    get closed() {
        return this.#state.closed;
    }
    /** A read handle for this broadcast, named by the path the origin created it at. */
    consume() {
        return makeConsumer({ state: this.#state, path: this.#path });
    }
    async #requested() {
        for (;;) {
            const request = dequeueRequest(this.#state);
            if (request)
                return request;
            const closed = this.#state.closed.peek();
            if (closed instanceof Error)
                throw closed;
            if (closed !== undefined)
                return undefined;
            await Signal.race(this.#state.requested, this.#state.closed);
        }
    }
    /** Insert a track that is served directly, without an on-demand request round-trip. */
    insertTrack(track) {
        if (this.#state.closed.peek() !== undefined) {
            throw new Error(`broadcast is closed: ${this.#state.closed.peek()}`);
        }
        const existing = this.#state.tracks.get(track.name);
        if (existing && existing.closed.peek() === undefined) {
            throw new Error(`duplicate track: ${track.name}`);
        }
        this.#state.tracks.set(track.name, track);
        void track.closed.then(() => {
            if (this.#state.tracks.get(track.name) === track) {
                this.#state.tracks.delete(track.name);
            }
        });
    }
    /** Create a track, insert it into the broadcast, and return its producer. */
    createTrack(name, info = {}) {
        const producer = new track.Producer(name).accept(info);
        this.insertTrack(producer);
        return producer;
    }
    /** Remove a statically inserted track by name. */
    removeTrack(name) {
        this.#state.tracks.delete(name);
    }
    /** A lazy read handle for a track on this broadcast. */
    track(name) {
        return trackOf(name, this);
    }
    #wire(register) {
        return {
            subscribe: (name, options) => subscribe(this.#state, name, options, register),
            resolveTrackInfo: (name) => resolveTrackInfo(this.#state, name),
            fetchGroup: (name, sequence, options) => fetchGroup(this.#state, name, sequence, options),
            requested: () => this.#requested(),
        };
    }
    /**
     * Advertise this broadcast's exact path, or re-price a standing advertisement in place.
     *
     * Call it once the tracks a subscriber needs first (a catalog) exist. Until then the
     * broadcast exists for nobody, on its own origin or at a peer. Retracts on
     * {@link unannounce} or {@link close}. Throws if this producer was not created through an
     * origin, or if the broadcast is already closed.
     */
    announce(route = Route.default) {
        if (this.#state.closed.peek() !== undefined) {
            throw new Error(`broadcast is closed: ${this.#state.closed.peek()}`);
        }
        if (!this.#announcer)
            throw new Error("broadcast is not attached to an origin");
        this.#announcer.announce(Route.normalize(route));
    }
    /**
     * Retract the advertisement of this broadcast's path, if any, from local consumers and
     * peers alike. {@link announce} brings it back.
     */
    unannounce() {
        this.#announcer?.unannounce();
    }
    close(abort) {
        this.#announcer?.unannounce();
        this.#announcer = undefined;
        closeState(this.#state, abort);
    }
}
// Constructs a Consumer from within this module without exposing a public constructor
// that would leak the unexported BroadcastState. Assigned in the class's static block.
let makeConsumer;
/**
 * The read side of a broadcast.
 *
 * Created internally: obtain one from {@link Producer.consume} or an origin request.
 * The wire layers subclass it to resolve tracks over the network.
 *
 * @public
 */
export class Consumer {
    #state;
    #path;
    // Guards against a double close() on this handle over-decrementing the consumer count.
    #closed = false;
    constructor(shared) {
        this.#state = shared?.state ?? new BroadcastState();
        this.#path = shared?.path ?? Path.empty();
        this.#state.consumers++;
        registerWire(this, {
            subscribe: (name, options) => subscribe(this.#state, name, options, true),
            resolveTrackInfo: (name) => resolveTrackInfo(this.#state, name),
            fetchGroup: (name, sequence, options) => fetchGroup(this.#state, name, sequence, options),
            requested: () => this.#requested(),
        });
    }
    static {
        makeConsumer = (shared) => new Consumer(shared);
        hooks.stampPath = (target, path) => {
            if (target instanceof Consumer)
                target.#path = path;
            else
                stampProducer(target, path);
        };
    }
    /**
     * The path this handle names the broadcast by, which relative references in its catalog
     * (hang's `broadcast` field) resolve against.
     *
     * An origin stamps each handle it hands out with the path it was requested at, relative to
     * that origin handle's scope root, and a broadcast it created with the path it was created at.
     * Empty for a standalone broadcast, which is then its own root: any `..` reference escapes.
     */
    get path() {
        return this.#path;
    }
    /**
     * Settles once the broadcast closes: `null` on a clean close, or the abort {@link Error}.
     * Peek it synchronously (`undefined` while open), observe it reactively, or `await` it.
     *
     * Shared by every {@link clone}: it settles once the last handle closes. The subscribing
     * wire layer peeks it to evict a closed entry from its per-path consume cache.
     */
    get closed() {
        return this.#state.closed;
    }
    /**
     * Return another handle to the same broadcast, reference-counted with this one.
     *
     * Both handles read the same tracks, carry the same {@link path}, and share one {@link closed}
     * state; the broadcast closes only once *every* handle has {@link close}d. Used by the connection's per-path
     * consume cache to share one subscription across callers. Subclasses that resolve info over
     * the wire override this to preserve their type (see the wire layer's consumed broadcast).
     */
    clone() {
        return new Consumer(this.shareState());
    }
    // Hand this consumer's backing state and path to a clone. Opaque (`never`) so the state type
    // stays unexported; a subclass passes it straight back into its own `super(...)`.
    shareState() {
        return { state: this.#state, path: this.#path };
    }
    /** Get a lazy handle for a track on this broadcast. Repeat subscriptions dedupe onto one upstream subscription. */
    track(name) {
        return trackOf(name, this);
    }
    async #requested() {
        for (;;) {
            const request = dequeueRequest(this.#state);
            if (request)
                return request;
            const closed = this.#state.closed.peek();
            if (closed instanceof Error)
                throw closed;
            if (closed !== undefined)
                return undefined;
            await Signal.race(this.#state.requested, this.#state.closed);
        }
    }
    close(abort) {
        if (this.#closed)
            return;
        this.#closed = true;
        if (--this.#state.consumers > 0)
            return;
        closeState(this.#state, abort);
    }
}
//# sourceMappingURL=broadcast.js.map