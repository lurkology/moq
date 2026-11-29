import * as Filter from "./filter.js";
import * as Message from "./message.js";
import * as Namespace from "./namespace.js";
import { Parameters } from "./parameters.js";
import * as Properties from "./properties.js";
import { Version } from "./version.js";
// we only support Group Order descending
const GROUP_ORDER = 0x02;
/**
 * The filter this implementation joins a live track with.
 *
 * moq-lite joins at the start of the current group, which is a decodable point, and
 * draft-20's relative form is the first that can name it without knowing Largest Object.
 * Earlier drafts request unfiltered delivery because this client does not send joining FETCH.
 */
export function joinFilter(version) {
    return Filter.isDraft20(version) ? { kind: "relative", groups: 1n } : { kind: "unfiltered" };
}
export class Subscribe {
    static id = 0x03;
    requestId;
    trackNamespace;
    trackName;
    subscriberPriority;
    /** Which Objects the subscription delivers, resolved by the publisher against the live edge. */
    filter;
    /** The draft-20 backfill requested alongside it, or `undefined` for none. */
    fill;
    /** Whether the subscriber wants Track Properties on the response (INCLUDE_PROPERTIES). */
    propertiesWanted;
    /** Whether Objects are forwarded (FORWARD). We only serve forwarding subscriptions. */
    forward;
    /** Whether the request carried a Range Filter, which we refuse. Never encoded. */
    rangeFilters;
    constructor({ requestId, trackNamespace, trackName, subscriberPriority, filter, fill, propertiesWanted, forward, rangeFilters, }) {
        this.requestId = requestId;
        this.trackNamespace = trackNamespace;
        this.trackName = trackName;
        this.subscriberPriority = subscriberPriority;
        this.filter = filter ?? { kind: "unfiltered" };
        this.fill = fill;
        this.propertiesWanted = propertiesWanted ?? true;
        this.forward = forward ?? true;
        this.rangeFilters = rangeFilters ?? false;
    }
    async #encode(w, version) {
        await w.u62(this.requestId);
        if (version === Version.DRAFT_17) {
            await w.u62(0n); // required_request_id_delta = 0 (draft-17 only, removed in draft-18 per #1615)
        }
        await Namespace.encode(w, this.trackNamespace);
        await w.string(this.trackName);
        if (version === Version.DRAFT_14) {
            await w.u8(this.subscriberPriority);
            await w.u8(GROUP_ORDER);
            await w.bool(this.forward);
            await w.write(Filter.encode(this.filter, version));
            await w.u53(0); // no parameters
        }
        else {
            // v15+: fields moved into parameters
            const params = new Parameters();
            params.subscriberPriority = this.subscriberPriority;
            params.groupOrder = GROUP_ORDER;
            params.forward = this.forward;
            params.subscriptionFilter = this.filter;
            // FILL_PARAMETERS and INCLUDE_PROPERTIES arrived in draft-20. An older peer reads
            // either as an unknown parameter, which is a protocol violation, so they are
            // dropped rather than downgraded.
            if (Filter.isDraft20(version)) {
                if (this.fill) {
                    params.fillParameters = Filter.encodeFill(this.fill, version);
                }
                // The default is 1, so only the opt-out is worth bytes.
                if (!this.propertiesWanted) {
                    params.includeProperties = false;
                }
            }
            await params.encode(w, version);
        }
    }
    async encode(w, version) {
        return Message.encode(w, (mw) => this.#encode(mw, version));
    }
    static async decode(r, version) {
        return Message.decode(r, (mr) => Subscribe.#decode(mr, version));
    }
    static async #decode(r, version) {
        const requestId = await r.u62();
        if (version === Version.DRAFT_17) {
            await r.u62(); // required_request_id_delta (read and ignore)
        }
        const trackNamespace = await Namespace.decode(r);
        const trackName = await r.string();
        if (version === Version.DRAFT_14) {
            const subscriberPriority = await r.u8();
            let groupOrder = await r.u8();
            if (groupOrder > 2) {
                throw new Error(`unknown group order: ${groupOrder}`);
            }
            if (groupOrder === 0) {
                groupOrder = GROUP_ORDER; // default to descending
            }
            const forward = await r.bool();
            const filter = await Filter.decodeInline(r);
            await Parameters.decode(r, version); // ignore parameters
            return new Subscribe({ requestId, trackNamespace, trackName, subscriberPriority, filter, forward });
        }
        // v15+: fields are in parameters
        const params = await Parameters.decode(r, version);
        const subscriberPriority = params.subscriberPriority ?? 128;
        let groupOrder = params.groupOrder ?? GROUP_ORDER;
        if (groupOrder > 2) {
            throw new Error(`unknown group order: ${groupOrder}`);
        }
        if (groupOrder === 0) {
            groupOrder = GROUP_ORDER; // default to descending
        }
        // FILL_PARAMETERS and INCLUDE_PROPERTIES are draft-20 additions, and the Range
        // Filters draft-19 ones. An unknown message parameter is a protocol violation, so
        // they stay rejected on the drafts that predate them rather than being quietly
        // tolerated.
        const draft20 = Filter.isDraft20(version);
        if ((params.fillParameters !== undefined || params.includeProperties !== undefined) && !draft20) {
            throw new Error("FILL_PARAMETERS and INCLUDE_PROPERTIES need draft-20");
        }
        if (params.rangeFilters && !Filter.hasRangeFilters(version)) {
            throw new Error("Range Filters need draft-19");
        }
        if (params.trackPropertyFilter) {
            throw new Error("TRACK_PROPERTY_FILTER is not allowed on SUBSCRIBE");
        }
        // An absent LOCATION_FILTER means the subscription is unfiltered.
        const filter = params.subscriptionFilter ?? { kind: "unfiltered" };
        const rawFill = params.fillParameters;
        const fill = rawFill !== undefined ? Filter.decodeFill(rawFill, version) : undefined;
        return new Subscribe({
            requestId,
            trackNamespace,
            trackName,
            subscriberPriority,
            filter,
            fill,
            // Defaults to 1, so an absent parameter means the subscriber wants them.
            propertiesWanted: params.includeProperties ?? true,
            forward: params.forward ?? true,
            rangeFilters: params.rangeFilters,
        });
    }
}
export class SubscribeOk {
    static id = 0x04;
    requestId;
    trackAlias;
    /**
     * The largest Location in the track (LARGEST_OBJECT), which the draft requires once the
     * track has content. It is what a subscriber sizes a fill against.
     */
    largest;
    /**
     * The Track Properties to send (draft-17+): the track's Timescale and our group order.
     *
     * Empty opts the response out of properties entirely, which is what a peer that sent
     * INCLUDE_PROPERTIES=0 asked for; declaring no Timescale also opts the track out of
     * timestamps, so the subscriber times objects by arrival.
     */
    properties;
    constructor({ requestId, trackAlias, largest, properties, }) {
        this.requestId = requestId;
        this.trackAlias = trackAlias;
        this.largest = largest;
        this.properties = properties ?? {};
    }
    async #encode(w, version) {
        if (version === Version.DRAFT_14 || version === Version.DRAFT_15 || version === Version.DRAFT_16) {
            if (this.requestId === undefined)
                throw new Error("requestId required for draft14-16");
            await w.u62(this.requestId);
        }
        await w.u62(this.trackAlias);
        if (version === Version.DRAFT_14) {
            await w.u62(0n); // expires = 0
            await w.u8(this.properties.groupOrder ?? GROUP_ORDER);
            await w.bool(this.largest !== undefined);
            if (this.largest !== undefined) {
                await w.u62(this.largest.groupId);
                await w.u62(this.largest.objectId);
            }
            await w.u53(0); // no parameters
        }
        else {
            // v15+: just parameters after track_alias
            const params = new Parameters();
            // GROUP_ORDER is a legal SUBSCRIBE_OK parameter only through draft-15; a later peer
            // closes the session with PROTOCOL_VIOLATION when it sees one. The publisher's
            // preference is a DEFAULT_PUBLISHER_GROUP_ORDER track property instead, which we
            // write from draft-17 on. Draft-16 gets neither form; see Properties.encode.
            if (version === Version.DRAFT_15 && this.properties.groupOrder !== undefined) {
                params.groupOrder = this.properties.groupOrder;
            }
            if (this.largest !== undefined) {
                params.largest = this.largest;
            }
            await params.encode(w, version);
            // Track Properties are the final field, so nothing may follow.
            await Properties.encode(w, this.properties, version);
        }
    }
    async encode(w, version) {
        return Message.encode(w, (mw) => this.#encode(mw, version));
    }
    static async decode(r, version) {
        return Message.decode(r, (mr) => SubscribeOk.#decode(mr, version));
    }
    static async #decode(r, version) {
        const requestId = version === Version.DRAFT_14 || version === Version.DRAFT_15 || version === Version.DRAFT_16
            ? await r.u62()
            : undefined;
        const trackAlias = await r.u62();
        let largest;
        let properties = {};
        if (version === Version.DRAFT_14) {
            // EXPIRES is when the publisher expects to end the subscription. That end
            // arrives as PUBLISH_DONE regardless, so there is nothing to act on.
            await r.u62();
            await r.u8(); // Don't care about group order
            const contentExists = await r.bool();
            if (contentExists) {
                const groupId = await r.u62();
                const objectId = await r.u62();
                largest = { groupId, objectId };
            }
            await Parameters.decode(r, version); // ignore parameters
        }
        else {
            // v15+: parameters followed by Track Properties (draft-17+). LARGEST_OBJECT is
            // required on every draft once the track has content, so rejecting it would tear
            // down a session over a parameter compliant publishers must send.
            largest = (await Parameters.decode(r, version)).largest;
            properties = await Properties.decode(r, version);
        }
        return new SubscribeOk({ requestId, trackAlias, largest, properties });
    }
}
export class SubscribeError {
    static id = 0x05;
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
        return Message.decode(r, SubscribeError.#decode);
    }
    static async #decode(r) {
        const requestId = await r.u62();
        const errorCode = Number(await r.u62());
        const reasonPhrase = await r.string();
        return new SubscribeError({ requestId, errorCode, reasonPhrase });
    }
}
export class SubscribeUpdate {
    static id = 0x02;
    requestId;
    constructor({ requestId }) {
        this.requestId = requestId;
    }
    async #encode(w, version) {
        if (version === Version.DRAFT_14) {
            await w.u62(this.requestId);
            await w.u62(0n); // subscription_request_id
            await w.u62(0n); // start_group
            await w.u62(0n); // start_object
            await w.u62(0n); // end_group
            await w.u8(128); // subscriber_priority
            await w.bool(true); // forward
            await w.u53(0); // no parameters
        }
        else if (version === Version.DRAFT_15 || version === Version.DRAFT_16) {
            await w.u62(this.requestId);
            await w.u62(0n); // subscription_request_id
            const params = new Parameters();
            await params.encode(w, version);
        }
        else {
            // v17+: REQUEST_UPDATE
            await w.u62(this.requestId);
            if (version === Version.DRAFT_17) {
                await w.u62(0n); // required_request_id_delta (draft-17 only, removed in draft-18 per #1615)
            }
            const params = new Parameters();
            await params.encode(w, version);
        }
    }
    async encode(w, version) {
        return Message.encode(w, (mw) => this.#encode(mw, version));
    }
    static async decode(r, version) {
        return Message.decode(r, (mr) => SubscribeUpdate.#decode(mr, version));
    }
    static async #decode(r, version) {
        if (version === Version.DRAFT_14) {
            const requestId = await r.u62();
            await r.u62(); // subscription_request_id
            await r.u62(); // start_group
            await r.u62(); // start_object
            await r.u62(); // end_group
            await r.u8(); // subscriber_priority
            await r.bool(); // forward
            await Parameters.decode(r, version); // parameters
            return new SubscribeUpdate({ requestId });
        }
        else if (version === Version.DRAFT_15 || version === Version.DRAFT_16) {
            const requestId = await r.u62();
            await r.u62(); // subscription_request_id
            await Parameters.decode(r, version);
            return new SubscribeUpdate({ requestId });
        }
        else {
            // v17+: REQUEST_UPDATE
            const requestId = await r.u62();
            if (version === Version.DRAFT_17) {
                await r.u62(); // required_request_id_delta (draft-17 only, removed in draft-18 per #1615)
            }
            await Parameters.decode(r, version);
            return new SubscribeUpdate({ requestId });
        }
    }
}
export class Unsubscribe {
    static id = 0x0a;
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
        return Message.decode(r, Unsubscribe.#decode);
    }
    static async #decode(r) {
        const requestId = await r.u62();
        return new Unsubscribe({ requestId });
    }
}
//# sourceMappingURL=subscribe.js.map