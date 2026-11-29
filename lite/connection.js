import { Once, Signal } from "@moq/signals";
import { transportStats } from "../connection/stats.js";
import { transportOf } from "../connection/transport.js";
import { closeError, error, fromClose, ProtocolViolation, StreamCode, StreamError, sessionCause } from "../error.js";
import { randomHop } from "../hop.js";
import { Readers, Stream, Writer } from "../stream.js";
import { registerWire } from "../wire.js";
import { AnnounceRequest } from "./announce.js";
import { Fetch } from "./fetch.js";
import { Goaway } from "./goaway.js";
import { Group } from "./group.js";
import { Publisher } from "./publisher.js";
import { SessionInfo } from "./session.js";
import { ProbeLevel, Setup } from "./setup.js";
import { DataType, StreamId } from "./stream.js";
import { Subscribe } from "./subscribe.js";
import { Subscriber } from "./subscriber.js";
import { Track as TrackMessage } from "./track.js";
import { hasDatagrams, hasProbeRtt, hasSetupStream, versionName } from "./version.js";
/**
 * Represents a connection to a MoQ server.
 *
 * @public
 */
export class Connection {
    // The URL of the connection.
    url;
    // The version of the connection as a human-readable string.
    version;
    // The wire transport this session runs over.
    transport;
    /** Whether the relay supports broadcast discovery; see {@link Established.discovery}. */
    discovery;
    // The version used for encoding/decoding.
    #version;
    // The established WebTransport session.
    #quic;
    // Use to receive/send session messages.
    #session;
    // Module for contributing tracks.
    #publisher;
    // Module for distributing tracks.
    #subscriber;
    /** The peer's PROBE estimates; see {@link Established.probe}. */
    probe;
    /** Random per-connection Hop ID. Shared by Publisher (for outbound hop
     * chains) and Subscriber (available for optional self-filtering on announces). */
    hop;
    // The peer's SETUP, recorded once its Setup stream is read (lite-05+). Streams whose
    // encoding depends on a negotiated capability (e.g. PROBE) wait on this. undefined
    // until the peer's SETUP arrives; stays undefined forever on older drafts.
    #peerSetup = new Signal(undefined);
    // Mirrors the role out of #peerSetup, so the public surface exposes the peer's declared
    // direction without handing out the whole SETUP (whose probe level gates our own streams).
    #peerRole = new Signal(undefined);
    // Written by the Subscriber as PROBE messages arrive.
    #probe = new Signal({});
    // The peer's GOAWAY. Lite carries no deadline, so only the URI is set.
    #goaway = new Once();
    /**
     * The {@link Role} the peer advertised in its SETUP, for a server deciding whether the
     * peer's authorization grants the direction it intends to use.
     *
     * `undefined` until the peer's SETUP arrives, and forever on pre-lite-05 versions, which
     * carry no in-band role. {@link Role.Both} is the absence of the parameter, so it is what
     * a peer reports when it declines to declare a direction, sends a value we don't
     * recognize, or is a server (which never sends one).
     */
    get peerRole() {
        return this.#peerRole;
    }
    /**
     * Creates a new Connection instance.
     *
     * @internal
     */
    constructor({ url, quic, version, session, discovery = true, publish }) {
        this.url = url;
        this.#quic = quic;
        this.#session = session;
        // The session stream was opened at the SETUP exchange's version; the rest of it speaks this one.
        if (session) {
            session.reader.version = version;
            session.writer.version = version;
        }
        this.version = versionName(version);
        this.#version = version;
        this.transport = transportOf(quic);
        this.discovery = discovery;
        this.probe = this.#probe;
        this.hop = randomHop();
        this.#publisher = new Publisher(this.#quic, this.#version, this.hop, publish);
        this.#subscriber = new Subscriber(this.#quic, this.#version, this.hop, this.#probe, this.#peerSetup);
        registerWire(this, { consume: (path) => this.#subscriber.consume(path), goaway: this.#goaway });
        void this.#run();
    }
    /**
     * Closes the connection.
     */
    close() {
        this.#publisher.close();
        this.#subscriber.close();
        try {
            // TODO: For whatever reason, this try/catch doesn't seem to work..?
            this.#quic.close();
        }
        catch {
            // ignore
        }
    }
    async #run() {
        const tasks = [this.#runSession(), this.#runBidis(), this.#runUnis()];
        if (hasSetupStream(this.#version)) {
            tasks.push(this.#sendSetup());
        }
        tasks.push(this.#subscriber.runProbe());
        // Route incoming QUIC datagrams into their subscriptions (lite-05+; runDatagrams
        // no-ops on a transport that doesn't carry them).
        if (hasDatagrams(this.#version)) {
            tasks.push(this.#subscriber.runDatagrams());
        }
        let fatal;
        try {
            await Promise.all(tasks);
        }
        catch (err) {
            console.error("fatal error running connection", err);
            // A session-sourced failure is the peer's close, not the raw transport error.
            fatal = await sessionCause(this.#quic, err);
        }
        finally {
            // The session died under every track it was receiving, so they end with its
            // error. A deliberate close() already ended them cleanly, which makes this a no-op.
            this.#subscriber.close(fatal ?? (await closeError(this.#quic)));
            this.close();
        }
    }
    announced(scope, options) {
        return this.#subscriber.announced(scope, options);
    }
    async #runSession() {
        if (!this.#session) {
            return;
        }
        try {
            for (;;) {
                const msg = await SessionInfo.decodeMaybe(this.#session.reader, this.#version);
                if (!msg)
                    break;
            }
        }
        finally {
            console.debug("session stream closed");
        }
    }
    // Open the unidirectional Setup Stream, send our single SETUP, and FIN (lite-05+).
    // The browser uses WebTransport, which carries the request URI, so we advertise no
    // path and leave routing to the URL. The probe level reflects what this transport
    // can actually measure; we never pad, so we never advertise Increase.
    // Role stays Both: the publish origin starts empty and fills later, and consume is
    // called after this point, so there is nothing to narrow yet. The origin declares
    // our session identity so the peer can filter
    // reflected announcements (lite-06 removed ANNOUNCE_REQUEST's exclude_hop for it).
    async #sendSetup() {
        const writer = await Writer.open(this.#quic, { version: this.#version });
        try {
            await writer.u53(DataType.Setup);
            const probe = await probeLevel(this.#quic, this.#version);
            await new Setup({ probe, hop: this.hop }).encode(writer, this.#version);
            writer.close();
        }
        catch (err) {
            writer.reset(err);
            throw err;
        }
    }
    async #runBidis() {
        for (;;) {
            const stream = await Stream.accept(this.#quic, this.#version);
            if (!stream)
                break;
            this.#runBidi(stream)
                .catch((err) => {
                stream.writer.reset(err);
                // A protocol violation on one stream is the peer breaking the session.
                // Resetting that stream leaves it free to repeat the violation; a duplicate
                // GOAWAY is the one this dispatcher raises.
                if (err instanceof ProtocolViolation)
                    this.close();
            })
                .finally(() => {
                stream.writer.close();
            });
        }
    }
    async #runBidi(stream) {
        const typ = await stream.reader.u53();
        if (typ === StreamId.Session) {
            throw new Error("duplicate session stream");
        }
        else if (typ === StreamId.Announce) {
            const msg = await AnnounceRequest.decode(stream.reader, this.#version);
            await this.#publisher.runAnnounce(msg, stream);
        }
        else if (typ === StreamId.Subscribe) {
            const msg = await Subscribe.decode(stream.reader, this.#version);
            await this.#publisher.runSubscribe(msg, stream);
        }
        else if (typ === StreamId.Fetch) {
            const msg = await Fetch.decode(stream.reader, this.#version);
            await this.#publisher.runFetch(msg, stream);
        }
        else if (typ === StreamId.Track) {
            const msg = await TrackMessage.decode(stream.reader, this.#version);
            await this.#publisher.runTrackInfo(msg, stream);
        }
        else if (typ === StreamId.Probe) {
            await this.#publisher.runProbe(stream);
        }
        else if (typ === StreamId.Goaway) {
            const msg = await Goaway.decode(stream.reader, this.#version);
            // A peer sends at most one; a second is a protocol violation.
            if (this.#goaway.peek() !== undefined)
                throw new ProtocolViolation("duplicate GOAWAY");
            this.#goaway.set({ uri: msg.uri });
        }
        else {
            throw new Error(`unknown stream type: ${typ.toString()}`);
        }
    }
    async #runUnis() {
        const readers = new Readers(this.#quic, this.#version);
        for (;;) {
            const stream = await readers.next();
            if (!stream)
                break;
            this.#runUni(stream)
                .then(() => {
                stream.stop(new StreamError(StreamCode.Cancel, { message: "cancel" }));
            })
                .catch((err) => {
                stream.stop(err);
            });
        }
    }
    async #runUni(stream) {
        const typ = await stream.u53();
        if (typ === DataType.Group) {
            const msg = await Group.decode(stream, this.#version);
            await this.#subscriber.runGroup(msg, stream);
        }
        else if (typ === DataType.Setup) {
            // The peer sends exactly one SETUP, then FINs. Record it so capability-gated
            // streams (e.g. PROBE) can react, then drain to the FIN.
            const setup = await Setup.decode(stream, this.#version);
            this.#peerSetup.set(setup);
            this.#peerRole.set(setup.role);
        }
        else {
            throw new Error(`unknown stream type: ${typ.toString()}`);
        }
    }
    /** Snapshot the transport's counters; see {@link Established.stats}. */
    async stats() {
        return transportStats(this.#quic);
    }
    /** Resolves when the session closes, decoding the peer's close code; see {@link Established.closed}. */
    get closed() {
        return this.#quic.closed.then(fromClose, (err) => error(err));
    }
}
/**
 * The probe level to advertise in SETUP, from what the transport can measure.
 *
 * `Report` claims we can measure and periodically report, so it is only truthful
 * when a metric this version can carry actually exists. The qmux/WebSocket fallback
 * implements no `getStats()` at all, and even a transport that has one may report
 * neither figure. Advertising `Report` and then holding the subscriber's PROBE
 * stream open with nothing to send is the state this avoids; the subscriber's own
 * gate then skips a stream it could not use.
 *
 * Mirrors `ProbeLevel::detect` in `moq-net`, including its limitation: a metric
 * that only appears after SETUP reads as unsupported here.
 *
 * @internal
 */
export async function probeLevel(quic, version) {
    const getStats = quic.getStats;
    if (typeof getStats !== "function")
        return ProbeLevel.None;
    // A transport that can't answer tells us nothing, which is itself an answer.
    let stats;
    try {
        stats = await getStats.call(quic);
    }
    catch {
        return ProbeLevel.None;
    }
    const rtt = hasProbeRtt(version) ? stats.smoothedRtt : undefined;
    return stats.estimatedSendRate != null || rtt != null ? ProbeLevel.Report : ProbeLevel.None;
}
//# sourceMappingURL=connection.js.map