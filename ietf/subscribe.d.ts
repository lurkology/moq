import type * as Path from "../path.ts";
import type { Reader, Writer } from "../stream.ts";
import * as Filter from "./filter.ts";
import { type MessageLocation } from "./parameters.ts";
import * as Properties from "./properties.ts";
import { type IetfVersion } from "./version.ts";
/**
 * The filter this implementation joins a live track with.
 *
 * moq-lite joins at the start of the current group, which is a decodable point, and
 * draft-20's relative form is the first that can name it without knowing Largest Object.
 * Earlier drafts request unfiltered delivery because this client does not send joining FETCH.
 */
export declare function joinFilter(version: IetfVersion): Filter.Filter;
export declare class Subscribe {
    #private;
    static id: number;
    requestId: bigint;
    trackNamespace: Path.Valid;
    trackName: string;
    subscriberPriority: number;
    /** Which Objects the subscription delivers, resolved by the publisher against the live edge. */
    filter: Filter.Filter;
    /** The draft-20 backfill requested alongside it, or `undefined` for none. */
    fill?: Filter.Fill;
    /** Whether the subscriber wants Track Properties on the response (INCLUDE_PROPERTIES). */
    propertiesWanted: boolean;
    /** Whether Objects are forwarded (FORWARD). We only serve forwarding subscriptions. */
    forward: boolean;
    /** Whether the request carried a Range Filter, which we refuse. Never encoded. */
    rangeFilters: boolean;
    constructor({ requestId, trackNamespace, trackName, subscriberPriority, filter, fill, propertiesWanted, forward, rangeFilters, }: {
        requestId: bigint;
        trackNamespace: Path.Valid;
        trackName: string;
        subscriberPriority: number;
        filter?: Filter.Filter;
        fill?: Filter.Fill;
        propertiesWanted?: boolean;
        forward?: boolean;
        rangeFilters?: boolean;
    });
    encode(w: Writer, version: IetfVersion): Promise<void>;
    static decode(r: Reader, version: IetfVersion): Promise<Subscribe>;
}
export declare class SubscribeOk {
    #private;
    static id: number;
    requestId: bigint | undefined;
    trackAlias: bigint;
    /**
     * The largest Location in the track (LARGEST_OBJECT), which the draft requires once the
     * track has content. It is what a subscriber sizes a fill against.
     */
    largest: MessageLocation | undefined;
    /**
     * The Track Properties to send (draft-17+): the track's Timescale and our group order.
     *
     * Empty opts the response out of properties entirely, which is what a peer that sent
     * INCLUDE_PROPERTIES=0 asked for; declaring no Timescale also opts the track out of
     * timestamps, so the subscriber times objects by arrival.
     */
    properties: Properties.Properties;
    constructor({ requestId, trackAlias, largest, properties, }: {
        requestId?: bigint;
        trackAlias: bigint;
        largest?: MessageLocation;
        properties?: Properties.Properties;
    });
    encode(w: Writer, version: IetfVersion): Promise<void>;
    static decode(r: Reader, version: IetfVersion): Promise<SubscribeOk>;
}
export declare class SubscribeError {
    #private;
    static id: number;
    requestId: bigint;
    errorCode: number;
    reasonPhrase: string;
    constructor({ requestId, errorCode, reasonPhrase, }: {
        requestId: bigint;
        errorCode: number;
        reasonPhrase: string;
    });
    encode(w: Writer, _version: IetfVersion): Promise<void>;
    static decode(r: Reader, _version: IetfVersion): Promise<SubscribeError>;
}
export declare class SubscribeUpdate {
    #private;
    static id: number;
    requestId: bigint;
    constructor({ requestId }: {
        requestId: bigint;
    });
    encode(w: Writer, version: IetfVersion): Promise<void>;
    static decode(r: Reader, version: IetfVersion): Promise<SubscribeUpdate>;
}
export declare class Unsubscribe {
    #private;
    static readonly id = 10;
    requestId: bigint;
    constructor({ requestId }: {
        requestId: bigint;
    });
    encode(w: Writer, _version: IetfVersion): Promise<void>;
    static decode(r: Reader, _version: IetfVersion): Promise<Unsubscribe>;
}
//# sourceMappingURL=subscribe.d.ts.map