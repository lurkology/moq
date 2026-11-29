import * as Cluster from "./cluster.js";
import * as Message from "./message.js";
import * as Namespace from "./namespace.js";
import { Parameters } from "./parameters.js";
import { Version } from "./version.js";
// True for the drafts that use the legacy 0x11 SUBSCRIBE_NAMESPACE message.
// Draft-18+ uses the renumbered 0x50 message instead.
function isLegacyVersion(version) {
    switch (version) {
        case Version.DRAFT_14:
        case Version.DRAFT_15:
        case Version.DRAFT_16:
        case Version.DRAFT_17:
            return true;
        default:
            return false;
    }
}
// SUBSCRIBE_NAMESPACE message (draft-18+, type 0x50).
//
// Draft-18 renumbered the message from 0x11 to 0x50 and dropped the Subscribe
// Options field when it split SUBSCRIBE_TRACKS (0x51) off into its own message
// type (#1542). Draft-14 through draft-17 use SubscribeNamespaceLegacy.
export class SubscribeNamespace {
    static id = 0x50;
    namespace;
    requestId;
    /** MoQ Hidden: also advertise hidden namespaces. Only sent to a peer that declared it. */
    hidden;
    constructor({ namespace, requestId, hidden = false, }) {
        this.namespace = namespace;
        this.requestId = requestId;
        this.hidden = hidden;
    }
    async #encode(w, version) {
        if (isLegacyVersion(version)) {
            throw new Error(`SUBSCRIBE_NAMESPACE (0x50) is draft-18+ only, not ${version}`);
        }
        await w.u62(this.requestId);
        await Namespace.encode(w, this.namespace);
        const params = new Parameters();
        params.hidden = this.hidden;
        await params.encode(w, version);
    }
    async encode(w, version) {
        return Message.encode(w, (wr) => this.#encode(wr, version));
    }
    static async decode(r, version) {
        return Message.decode(r, (rd) => SubscribeNamespace.#decode(rd, version));
    }
    static async #decode(r, version) {
        if (isLegacyVersion(version)) {
            throw new Error(`SUBSCRIBE_NAMESPACE (0x50) is draft-18+ only, not ${version}`);
        }
        const requestId = await r.u62();
        const namespace = await Namespace.decode(r);
        const params = await Parameters.decode(r, version);
        return new SubscribeNamespace({ namespace, requestId, hidden: params.hidden });
    }
}
// SUBSCRIBE_NAMESPACE message for draft-14 through draft-17 (type 0x11).
//
// In v16 this moves from the control stream to its own bidi stream. Draft-16/17
// carry a Subscribe Options field (NAMESPACE vs TRACKS); draft-17 additionally
// prefixes a Required Request ID delta (removed in draft-18 per #1615).
// Draft-18+ uses SubscribeNamespace.
export class SubscribeNamespaceLegacy {
    static id = 0x11;
    namespace;
    requestId;
    subscribeOptions; // v16/v17: default 0x01 (NAMESPACE only)
    /** MoQ Hidden: see {@link SubscribeNamespace.hidden}. */
    hidden;
    constructor({ namespace, requestId, subscribeOptions = 1, hidden = false, }) {
        this.namespace = namespace;
        this.requestId = requestId;
        this.subscribeOptions = subscribeOptions;
        this.hidden = hidden;
    }
    async #encode(w, version) {
        if (!isLegacyVersion(version)) {
            throw new Error(`legacy SUBSCRIBE_NAMESPACE (0x11) is draft-14..17 only, not ${version}`);
        }
        await w.u62(this.requestId);
        if (version === Version.DRAFT_17) {
            await w.u62(0n); // required_request_id_delta = 0 (draft-17 only, removed in draft-18 per #1615)
        }
        await Namespace.encode(w, this.namespace);
        if (version === Version.DRAFT_16 || version === Version.DRAFT_17) {
            await w.u53(this.subscribeOptions);
        }
        const params = new Parameters();
        params.hidden = this.hidden;
        await params.encode(w, version);
    }
    async encode(w, version) {
        return Message.encode(w, (wr) => this.#encode(wr, version));
    }
    static async decode(r, version) {
        return Message.decode(r, (rd) => SubscribeNamespaceLegacy.#decode(rd, version));
    }
    static async #decode(r, version) {
        if (!isLegacyVersion(version)) {
            throw new Error(`legacy SUBSCRIBE_NAMESPACE (0x11) is draft-14..17 only, not ${version}`);
        }
        const requestId = await r.u62();
        if (version === Version.DRAFT_17) {
            await r.u62(); // required_request_id_delta (draft-17 only, removed in draft-18 per #1615)
        }
        const namespace = await Namespace.decode(r);
        let subscribeOptions = 1;
        if (version === Version.DRAFT_16 || version === Version.DRAFT_17) {
            subscribeOptions = await r.u53();
        }
        const params = await Parameters.decode(r, version);
        // FORWARD is defined here from draft-15. Its value is ignored, but must be a boolean.
        const forward = params.vars.get(0x10n);
        if (version !== Version.DRAFT_14 && forward !== undefined && forward > 1n) {
            throw new Error(`invalid FORWARD parameter: ${forward}`);
        }
        return new SubscribeNamespaceLegacy({ namespace, requestId, subscribeOptions, hidden: params.hidden });
    }
}
/// SUBSCRIBE_TRACKS message ID (0x51) introduced in draft-18 (#1542).
///
/// moq-lite does not implement PUBLISH replication through a CDN, which is the
/// only thing SUBSCRIBE_TRACKS enables. We never send it and refuse each one
/// with REQUEST_ERROR NOT_SUPPORTED.
export const SUBSCRIBE_TRACKS_ID = 0x51;
export class SubscribeNamespaceOk {
    static id = 0x12;
    requestId;
    constructor({ requestId }) {
        this.requestId = requestId;
    }
    async #encode(w) {
        await w.u62(this.requestId);
    }
    async encode(w, _version) {
        return Message.encode(w, this.#encode.bind(this));
    }
    static async decode(r, _version) {
        return Message.decode(r, SubscribeNamespaceOk.#decode);
    }
    static async #decode(r) {
        const requestId = await r.u62();
        return new SubscribeNamespaceOk({ requestId });
    }
}
export class SubscribeNamespaceError {
    static id = 0x13;
    requestId;
    errorCode;
    reasonPhrase;
    constructor({ requestId, errorCode, reasonPhrase, }) {
        this.requestId = requestId;
        this.errorCode = errorCode;
        this.reasonPhrase = reasonPhrase;
    }
    async #encode(w) {
        await w.u62(this.requestId);
        await w.u62(BigInt(this.errorCode));
        await w.string(this.reasonPhrase);
    }
    async encode(w, _version) {
        return Message.encode(w, this.#encode.bind(this));
    }
    static async decode(r, _version) {
        return Message.decode(r, SubscribeNamespaceError.#decode);
    }
    static async #decode(r) {
        const requestId = await r.u62();
        const errorCode = Number(await r.u62());
        const reasonPhrase = await r.string();
        return new SubscribeNamespaceError({ requestId, errorCode, reasonPhrase });
    }
}
export class UnsubscribeNamespace {
    static id = 0x14;
    requestId;
    constructor({ requestId }) {
        this.requestId = requestId;
    }
    async #encode(w) {
        await w.u62(this.requestId);
    }
    async encode(w, _version) {
        return Message.encode(w, this.#encode.bind(this));
    }
    static async decode(r, _version) {
        return Message.decode(r, UnsubscribeNamespace.#decode);
    }
    static async #decode(r) {
        const requestId = await r.u62();
        return new UnsubscribeNamespace({ requestId });
    }
}
/**
 * NAMESPACE message (0x08), v16+, sent on the SUBSCRIBE_NAMESPACE bidi stream.
 *
 * The base message carries only the suffix. A session that negotiated the MoQ Cluster
 * extension uses the extended form instead, which appends a Parameters field so the
 * advertisement can carry its HOP_PATH and ROUTE_COST (see `cluster.ts`).
 */
export class SubscribeNamespaceEntry {
    static id = 0x08;
    suffix;
    /**
     * The MoQ Cluster parameters. Set selects the extended form, `undefined` the base one.
     * An endpoint must not append them on a session that did not negotiate.
     */
    cluster;
    constructor({ suffix, cluster }) {
        this.suffix = suffix;
        this.cluster = cluster;
    }
    async #encode(w, version) {
        await Namespace.encode(w, this.suffix);
        // The base form has no Parameters field at all, so there is nothing to write.
        if (this.cluster)
            await Cluster.intoParams(this.cluster).encode(w, version);
    }
    async encode(w, version) {
        return Message.encode(w, (wr) => this.#encode(wr, version));
    }
    /**
     * Decode the message, expecting the extended form when the session negotiated the MoQ
     * Cluster extension. See {@link PublishNamespace.decode}.
     */
    static async decode(r, version, negotiated = false) {
        return Message.decode(r, (rd) => SubscribeNamespaceEntry.#decode(rd, version, negotiated));
    }
    static async #decode(r, version, negotiated) {
        const suffix = await Namespace.decode(r);
        if (!negotiated)
            return new SubscribeNamespaceEntry({ suffix });
        return new SubscribeNamespaceEntry({ suffix, cluster: await Cluster.decodeParams(r, version) });
    }
}
/// NAMESPACE_DONE message (0x0E) — v16 only, sent on SUBSCRIBE_NAMESPACE bidi stream
export class SubscribeNamespaceEntryDone {
    static id = 0x0e;
    suffix;
    constructor({ suffix }) {
        this.suffix = suffix;
    }
    async #encode(w) {
        await Namespace.encode(w, this.suffix);
    }
    async encode(w, _version) {
        return Message.encode(w, this.#encode.bind(this));
    }
    static async decode(r, _version) {
        return Message.decode(r, SubscribeNamespaceEntryDone.#decode);
    }
    static async #decode(r) {
        const suffix = await Namespace.decode(r);
        return new SubscribeNamespaceEntryDone({ suffix });
    }
}
/// PUBLISH_BLOCKED message (0x0F) — draft-17 only, sent on SUBSCRIBE_NAMESPACE bidi stream
export class PublishBlocked {
    static id = 0x0f;
    suffix;
    trackName;
    constructor({ suffix, trackName }) {
        this.suffix = suffix;
        this.trackName = trackName;
    }
    async #encode(w) {
        await Namespace.encode(w, this.suffix);
        await w.string(this.trackName);
    }
    async encode(w, _version) {
        return Message.encode(w, this.#encode.bind(this));
    }
    static async decode(r, _version) {
        return Message.decode(r, PublishBlocked.#decode);
    }
    static async #decode(r) {
        const suffix = await Namespace.decode(r);
        const trackName = await r.string();
        return new PublishBlocked({ suffix, trackName });
    }
}
//# sourceMappingURL=subscribe_namespace.js.map