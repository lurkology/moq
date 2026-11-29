import type { Reader, Writer } from "../stream.ts";
import * as Filter from "./filter.ts";
import { type IetfVersion } from "./version.ts";
export declare const SetupOption: {
    readonly Path: 1n;
    readonly MaxRequestId: 2n;
    readonly AuthorizationToken: 3n;
    readonly MaxAuthTokenCacheSize: 4n;
    readonly Authority: 5n;
    readonly Implementation: 7n;
    /** HOP_ID, from the MoQ Cluster extension. See `cluster.ts`. */
    readonly HopId: 0x40b54n;
    /** RELAY_COST, from the MoQ Cluster extension. See `cluster.ts`. */
    readonly RelayCost: 0x40b56n;
    /** SOLICIT, from the MoQ Solicit extension. See `solicit.ts`. */
    readonly Solicit: 0x40b5an;
    /** HIDDEN, from the MoQ Hidden extension. See `hidden.ts`. */
    readonly Hidden: 0x40b5cn;
};
export declare class SetupOptions {
    vars: Map<bigint, bigint>;
    bytes: Map<bigint, Uint8Array>;
    constructor();
    get size(): number;
    setBytes(id: bigint, value: Uint8Array): void;
    setVarint(id: bigint, value: bigint): void;
    getBytes(id: bigint): Uint8Array | undefined;
    getVarint(id: bigint): bigint | undefined;
    removeBytes(id: bigint): boolean;
    removeVarint(id: bigint): boolean;
    encode(w: Writer, version: IetfVersion): Promise<void>;
    static decode(r: Reader, version: IetfVersion): Promise<SetupOptions>;
}
/** A `{Group, Object}` pair carried by a message parameter, such as LARGEST_OBJECT. */
export type MessageLocation = {
    groupId: bigint;
    objectId: bigint;
};
/** Message parameters used in control messages. */
export declare class Parameters {
    #private;
    vars: Map<bigint, bigint>;
    bytes: Map<bigint, Uint8Array>;
    constructor();
    /**
     * Whether the message carried a Range Filter. We advertise no MAX_FILTER_RANGES, so a
     * request with one is refused rather than served unfiltered.
     */
    get rangeFilters(): boolean;
    /** Whether the message carried TRACK_PROPERTY_FILTER, which only a SUBSCRIBE_TRACKS may. */
    get trackPropertyFilter(): boolean;
    /** Whether the message carried an AUTHORIZATION_TOKEN. */
    get authorizationToken(): boolean;
    get subscriberPriority(): number | undefined;
    set subscriberPriority(v: number);
    get groupOrder(): number | undefined;
    set groupOrder(v: number);
    get forward(): boolean | undefined;
    set forward(v: boolean);
    get publisherPriority(): number | undefined;
    set publisherPriority(v: number);
    get expires(): bigint | undefined;
    set expires(v: bigint);
    get deliveryTimeout(): bigint | undefined;
    set deliveryTimeout(v: bigint);
    get maxCacheDuration(): bigint | undefined;
    set maxCacheDuration(v: bigint);
    /** HIDDEN (MoQ Hidden): also advertise hidden namespaces. Absent and 0 both mean no. */
    get hidden(): boolean;
    set hidden(v: boolean);
    get largest(): MessageLocation | undefined;
    set largest(v: MessageLocation);
    /** LOCATION_FILTER: which Objects the subscription delivers. See `filter.ts`. */
    get subscriptionFilter(): Filter.Filter | undefined;
    set subscriptionFilter(v: Filter.Filter);
    /** FILL_PARAMETERS: the draft-20 backfill request, as its raw parameter value. */
    get fillParameters(): Uint8Array | undefined;
    set fillParameters(v: Uint8Array);
    /** INCLUDE_PROPERTIES: whether the peer wants Track Properties on the response. */
    get includeProperties(): boolean | undefined;
    set includeProperties(v: boolean);
    /** HOP_PATH: the hop chain an advertisement traversed, as its raw parameter value. */
    get hopPath(): Uint8Array | undefined;
    set hopPath(v: Uint8Array);
    /** ROUTE_COST: the accumulated cost of that path. Absent means 0. */
    get routeCost(): bigint | undefined;
    set routeCost(v: bigint);
    encode(w: Writer, version: IetfVersion): Promise<void>;
    static decode(r: Reader, version: IetfVersion): Promise<Parameters>;
}
//# sourceMappingURL=parameters.d.ts.map