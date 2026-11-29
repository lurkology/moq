import { Writer } from "../stream.js";
import { hasRangeFilters, isDraft20 } from "./filter.js";
import * as Message from "./message.js";
import * as Namespace from "./namespace.js";
import { Parameters } from "./parameters.js";
import { Version } from "./version.js";
/**
 * The header that begins a fetch stream (draft-20 section 11.4.4), naming the request it
 * answers. Written by the publisher when serving a subscription's fill.
 */
export class FetchHeader {
    /** The uni stream type, not a control message id. */
    static type = 0x5;
    /** The SUBSCRIBE (or FETCH) request this stream carries objects for. */
    requestId;
    constructor({ requestId }) {
        this.requestId = requestId;
    }
    /** Write the stream type and the header in one write, like a subgroup header. */
    async encode(w, version) {
        await w.write(await Writer.collect(version, async (h) => {
            await h.u53(FetchHeader.type);
            await h.u62(this.requestId);
        }));
    }
    /** Read the header, with the stream type already consumed. */
    static async decode(r, _version) {
        return new FetchHeader({ requestId: await r.u62() });
    }
}
/**
 * A FETCH request. We serve none, so only what a refusal needs is kept; the rest is
 * decoded so a legal request is refused rather than breaking the stream.
 */
export class Fetch {
    static id = 0x16;
    requestId;
    constructor({ requestId }) {
        this.requestId = requestId;
    }
    async #encode(_w) {
        throw new Error("FETCH messages are not supported");
    }
    async encode(w, _version) {
        return Message.encode(w, this.#encode.bind(this));
    }
    static async decode(r, version) {
        return Message.decode(r, (mr) => Fetch.#decode(mr, version));
    }
    static async #decode(r, version) {
        const requestId = await r.u62();
        if (version === Version.DRAFT_17) {
            await r.u62(); // required_request_id_delta
        }
        if (version === Version.DRAFT_14) {
            await r.u8(); // subscriber_priority
            await r.u8(); // group_order
        }
        if (isDraft20(version)) {
            // Draft-20 names the track up front and moves the range into LOCATION_FILTER.
            await Namespace.decode(r);
            await r.string();
        }
        else {
            const fetchType = await r.u53();
            switch (fetchType) {
                case 0x1: // Standalone: namespace, name, start and end Locations
                    await Namespace.decode(r);
                    await r.string();
                    for (let i = 0; i < 4; i++)
                        await r.u62();
                    break;
                case 0x2: // Relative Joining: subscription, group offset
                case 0x3: // Absolute Joining: subscription, group
                    await r.u62();
                    await r.u62();
                    break;
                default:
                    throw new Error(`unknown fetch type: ${fetchType}`);
            }
        }
        const params = await Parameters.decode(r, version);
        if (params.rangeFilters && !hasRangeFilters(version)) {
            throw new Error("Range Filters need draft-19");
        }
        if (params.trackPropertyFilter) {
            throw new Error("TRACK_PROPERTY_FILTER is not allowed on FETCH");
        }
        return new Fetch({ requestId });
    }
}
export class FetchOk {
    static id = 0x18;
    requestId;
    constructor({ requestId }) {
        this.requestId = requestId;
    }
    async #encode(_w) {
        throw new Error("FETCH_OK messages are not supported");
    }
    async encode(w, _version) {
        return Message.encode(w, this.#encode.bind(this));
    }
    static async decode(r, _version) {
        return Message.decode(r, FetchOk.#decode);
    }
    static async #decode(_r) {
        throw new Error("FETCH_OK messages are not supported");
    }
}
export class FetchError {
    static id = 0x19;
    requestId;
    errorCode;
    reasonPhrase;
    constructor({ requestId, errorCode, reasonPhrase, }) {
        this.requestId = requestId;
        this.errorCode = errorCode;
        this.reasonPhrase = reasonPhrase;
    }
    async #encode(_w) {
        throw new Error("FETCH_ERROR messages are not supported");
    }
    async encode(w, _version) {
        return Message.encode(w, this.#encode.bind(this));
    }
    static async decode(r, _version) {
        return Message.decode(r, FetchError.#decode);
    }
    static async #decode(_r) {
        throw new Error("FETCH_ERROR messages are not supported");
    }
}
// Removed in d17
export class FetchCancel {
    static id = 0x17;
    requestId;
    constructor({ requestId }) {
        this.requestId = requestId;
    }
    async #encode(_w) {
        throw new Error("FETCH_CANCEL messages are not supported");
    }
    async encode(w, _version) {
        return Message.encode(w, this.#encode.bind(this));
    }
    static async decode(r, _version) {
        return Message.decode(r, FetchCancel.#decode);
    }
    static async #decode(_r) {
        throw new Error("FETCH_CANCEL messages are not supported");
    }
}
//# sourceMappingURL=fetch.js.map