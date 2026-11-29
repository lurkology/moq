import { Once, Signal } from "@moq/signals";
import { transportStats } from "../connection/stats.js";
import { transportOf } from "../connection/transport.js";
import { error, fromClose, ProtocolViolation, SessionCode, StreamCode, StreamError } from "../error.js";
import { Readers } from "../stream.js";
import { registerWire } from "../wire.js";
import { ControlStreamAdapter, NativeSession } from "./adapter.js";
import * as Cluster from "./cluster.js";
import { Fetch, FetchHeader } from "./fetch.js";
import { GoAway } from "./goaway.js";
import { Group } from "./object.js";
import { Publish } from "./publish.js";
import { PublishNamespace } from "./publish_namespace.js";
import { Publisher } from "./publisher.js";
import { Subscribe, SubscribeUpdate } from "./subscribe.js";
import { SUBSCRIBE_TRACKS_ID, SubscribeNamespace, SubscribeNamespaceLegacy } from "./subscribe_namespace.js";
import { Subscriber } from "./subscriber.js";
import { TrackStatusRequest } from "./track.js";
import { Version, versionName } from "./version.js";
// The PADDING stream type (draft-18+): bytes a peer sends to probe for bandwidth.
const PADDING = 0x132b3e28n;
/**
 * Represents a connection to a MoQ server using moq-transport protocol.
 *
 * @public
 */
export class Connection {
    // The URL of the connection.
    url;
    // The negotiated protocol version.
    version;
    // The wire transport this session runs over.
    transport;
    /** Whether the relay supports broadcast discovery; see {@link Established.discovery}. */
    discovery;
    /** moq-transport has no PROBE, so this stays empty; see {@link Established.probe}. */
    probe = new Signal({});
    // The established WebTransport session.
    #quic;
    // Whether this side opened the session. Only a server may name a redirect.
    #client;
    // Session abstraction: adapter for v14-v16, native for v17.
    #session;
    // Module for contributing tracks.
    #publisher;
    // Module for distributing tracks.
    #subscriber;
    // What the peer declared about being solicited; see {@link Ietf.solicitFromSetup}.
    #solicit;
    // The Hop IDs this session declared; see {@link Cluster}.
    #cluster;
    // The peer's GOAWAY: read here on v17+, by the control stream adapter before that.
    #goaway;
    // Just to avoid logging when `close()` is called.
    #closed = false;
    /**
     * Creates a new Connection instance.
     * @param url - The URL of the connection
     * @param quic - The WebTransport session
     * @param control - The control/setup stream
     * @param maxRequestId - The initial max request ID
     * @param version - The negotiated protocol version
     * @param solicit - What the peer's SETUP declared (undefined when it declared nothing)
     * @param cluster - The Hop IDs the SETUP exchange settled, on the versions that negotiate them
     * @param early - Uni streams that arrived before the peer's SETUP
     *
     * @internal
     */
    constructor({ url, quic, control, maxRequestId, version, client, discovery = true, publish, solicit, hidden = false, cluster, early = [], }) {
        this.url = url;
        this.discovery = discovery;
        this.version = versionName(version);
        this.transport = transportOf(quic);
        this.#quic = quic;
        this.#client = client;
        // Two-path dispatch: v14-v16 uses adapter, v17+ uses native bidi streams
        if (version >= Version.DRAFT_17) {
            this.#session = new NativeSession(quic, version, client);
            this.#goaway = new Once();
            // v17+: control/setup stream only carries GoAway
            void this.#runGoAway(control, version);
        }
        else {
            const adapter = new ControlStreamAdapter(quic, control, version, maxRequestId, client);
            this.#session = adapter;
            this.#goaway = adapter.goaway;
            // Start the adapter read loop (routes control messages to virtual streams)
            void adapter.run().catch((err) => {
                if (!this.#closed)
                    console.error("adapter error", err);
                this.#close();
            });
        }
        this.#publisher = new Publisher({
            quic: this.#quic,
            session: this.#session,
            publish,
            requiresSolicitation: solicit ?? false,
            hidden,
            cluster,
        });
        this.#solicit = solicit;
        this.#cluster = cluster;
        this.#subscriber = new Subscriber({ session: this.#session, quic, cluster, hidden });
        registerWire(this, { consume: (path) => this.#subscriber.consume(path), goaway: this.#goaway });
        void this.#run(early);
    }
    /** Snapshot the transport's counters; see {@link Established.stats}. */
    async stats() {
        return transportStats(this.#quic);
    }
    /**
     * Closes the connection.
     */
    close() {
        if (this.#closed)
            return;
        this.#subscriber.close();
        this.#close();
    }
    // Close with the session code the peer should see, a clean close by default.
    #close(info) {
        if (this.#closed)
            return;
        this.#closed = true;
        // Before the session, whose own close would send a clean code first.
        try {
            this.#quic.close(info);
        }
        catch {
            // ignore
        }
        this.#session.close();
    }
    // The peer broke the protocol, so losing the stream is not enough: nothing stops it
    // repeating the violation on the next one.
    #violated(err) {
        this.#close({ closeCode: SessionCode.ProtocolViolation, reason: err.message });
    }
    async #run(early) {
        try {
            await Promise.all([this.#runBidis(), this.#runUnis(early), this.#publisher.runPublishNamespaces()]);
        }
        catch (err) {
            if (!this.#closed) {
                console.error("fatal error running connection", err);
            }
        }
        finally {
            this.#close();
        }
    }
    /** Gets an announced reader for `scope`; see {@link Established.announced}. */
    announced(scope, options) {
        return this.#subscriber.announced(scope, options);
    }
    /**
     * Accepts bidi streams (virtual for v14-v16, real for v17) and dispatches.
     */
    async #runBidis() {
        for (;;) {
            const stream = await this.#session.acceptBi();
            if (!stream)
                break;
            void this.#runBidi(stream).catch((err) => {
                console.error("error processing bidi stream", err);
                stream.abort(new Error("bidi stream error"));
                if (err instanceof ProtocolViolation)
                    this.#violated(err);
            });
        }
    }
    /**
     * Unified bidi stream dispatch. Reads typeId and routes to handler.
     * Matches the lite module's runBidi pattern.
     */
    async #runBidi(stream) {
        const typeId = await stream.reader.u53();
        switch (typeId) {
            // Draft-18 SUBSCRIBE_NAMESPACE (0x50) and the legacy 0x11 message decode
            // to the same request_id + namespace; the legacy options field is ignored.
            case SubscribeNamespace.id: {
                const msg = await SubscribeNamespace.decode(stream.reader, this.#session.version);
                await this.#publisher.runSubscribeNamespace(msg, stream);
                break;
            }
            case SubscribeNamespaceLegacy.id: {
                const legacy = await SubscribeNamespaceLegacy.decode(stream.reader, this.#session.version);
                const msg = new SubscribeNamespace({
                    requestId: legacy.requestId,
                    namespace: legacy.namespace,
                    hidden: legacy.hidden,
                });
                await this.#publisher.runSubscribeNamespace(msg, stream);
                break;
            }
            case SubscribeUpdate.id: {
                // REQUEST_UPDATE (0x02) is a follow-up, not a valid initial message
                throw new ProtocolViolation("unexpected REQUEST_UPDATE as initial message");
            }
            // Publisher handles incoming requests
            case Subscribe.id: {
                const msg = await Subscribe.decode(stream.reader, this.#session.version);
                await this.#publisher.runSubscribe(msg, stream);
                break;
            }
            case SUBSCRIBE_TRACKS_ID: {
                // 0x51 is only a message from draft-18 on.
                if (this.#session.version < Version.DRAFT_18) {
                    throw new ProtocolViolation("SUBSCRIBE_TRACKS before draft-18");
                }
                await this.#publisher.runSubscribeTracks(stream);
                break;
            }
            case TrackStatusRequest.id: {
                const msg = await TrackStatusRequest.decode(stream.reader, this.#session.version);
                await this.#publisher.runTrackStatusRequest(msg, stream);
                break;
            }
            case Fetch.id: {
                const msg = await Fetch.decode(stream.reader, this.#session.version);
                await this.#publisher.runFetch(msg, stream);
                break;
            }
            // Subscriber handles incoming notifications
            case PublishNamespace.id: {
                const msg = await PublishNamespace.decode(stream.reader, this.#session.version, Cluster.negotiated(this.#cluster));
                // We always declare that advertisements to us must be solicited (MoQ
                // Solicit), and writing the option at all proves the peer implements the
                // extension, whichever value it chose. It also cannot have advertised
                // before reading our SETUP, since our SETUP is what says whether
                // advertising unasked is allowed. So this is a bug in the peer, and a
                // silent one on both sides if we tolerate it.
                //
                // Draft-14/15 are exempt: they have no inline NAMESPACE, so a
                // PUBLISH_NAMESPACE request is also how a peer answers our
                // SUBSCRIBE_NAMESPACE there, and the message alone does not say which.
                const legacy = this.#session.version === Version.DRAFT_14 || this.#session.version === Version.DRAFT_15;
                if (this.#solicit !== undefined && !legacy) {
                    throw new ProtocolViolation(`unsolicited publish_namespace from a peer that implements MoQ Solicit: broadcast=${msg.trackNamespace}`);
                }
                await this.#subscriber.runPublishNamespace(msg, stream);
                break;
            }
            case Publish.id: {
                const msg = await Publish.decode(stream.reader, this.#session.version);
                await this.#subscriber.runPublish(msg, stream);
                break;
            }
            default:
                console.warn(`unexpected bidi stream type: 0x${typeId.toString(16)}`);
                stream.abort(new Error("unexpected stream type"));
        }
    }
    /**
     * Handles unidirectional streams for media delivery (groups).
     */
    async #runUnis(early) {
        // Streams that beat the SETUP go first, in arrival order.
        for (const stream of early)
            this.#spawnUni(stream);
        const readers = new Readers(this.#quic, this.#session.version);
        for (;;) {
            const stream = await readers.next();
            if (!stream)
                break;
            this.#spawnUni(stream);
        }
    }
    #spawnUni(stream) {
        this.#runUni(stream)
            .then(() => {
            stream.stop(new StreamError(StreamCode.Cancel, { message: "cancel" }));
        })
            .catch((err) => {
            console.error("error processing object stream", err);
            stream.stop(err);
            // An unknown or invalid stream type MUST close the session, not just the stream.
            if (err instanceof ProtocolViolation)
                this.#violated(err);
        });
    }
    async #runUni(stream) {
        const version = this.#session.version;
        // Full width, so an unknown type past 2^53 is still classified rather than thrown.
        const type = await stream.u62();
        // SUBGROUP_HEADER types match 0b0XX1XXXX; Group.decode validates the bits per draft.
        if (type <= 0xffn && (type & 0x90n) === 0x10n) {
            const header = await Group.decode(stream, version, Number(type));
            await this.#subscriber.handleGroup(header, stream);
            return;
        }
        // The receiver MUST discard padding. We read it to the end rather than cancel,
        // so a peer probing for bandwidth gets the throughput it is measuring.
        if (type === PADDING && version >= Version.DRAFT_18) {
            await stream.discard();
            return;
        }
        // We never FETCH, so a fetch response answers nothing of ours.
        if (type === BigInt(FetchHeader.type))
            throw new Error("unexpected fetch stream");
        // Anything else is unknown, and a second SETUP is a violation too.
        throw new ProtocolViolation(`unknown uni stream type: 0x${type.toString(16)}`);
    }
    /**
     * v17+ only: reads GoAway from the setup/control stream.
     *
     * The session keeps serving after a GOAWAY so its groups in flight can finish while the
     * caller migrates; only the stream ending, or a second GOAWAY, closes it here.
     */
    async #runGoAway(controlStream, version) {
        try {
            for (;;) {
                const done = await controlStream.reader.done();
                if (done)
                    return;
                const typeId = await controlStream.reader.u53();
                if (typeId !== GoAway.id) {
                    console.warn(`unexpected message on setup stream: 0x${typeId.toString(16)}`);
                    return;
                }
                const msg = await GoAway.decode(controlStream.reader, version);
                if (this.#goaway.peek() !== undefined)
                    throw new ProtocolViolation("duplicate GOAWAY");
                // A client may leave, but only the server may name where to go.
                if (!this.#client && msg.newSessionUri !== "") {
                    throw new ProtocolViolation("client GOAWAY must not name a redirect");
                }
                this.#goaway.set(msg.drain());
            }
        }
        catch (err) {
            if (!this.#closed) {
                console.error("error reading setup stream", err);
            }
        }
        finally {
            this.#close();
        }
    }
    /** Resolves when the session closes, decoding the peer's close code; see {@link Established.closed}. */
    get closed() {
        return this.#quic.closed.then(fromClose, (err) => error(err));
    }
}
//# sourceMappingURL=connection.js.map