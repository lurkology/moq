/**
 * The Location Filter carried by SUBSCRIBE, and draft-20's fill request.
 *
 * @module
 */
import type { Reader } from "../stream.ts";
import { type IetfVersion } from "./version.ts";
/** Which Objects a subscription delivers. */
export type Filter = 
/** Every Object in the track, encoded by omitting the parameter. */
{
    kind: "unfiltered";
}
/** The next Object after the live edge, which can begin mid-group. */
 | {
    kind: "nextObject";
}
/**
 * The given number of groups back from the next group, always open ended.
 * Zero is the next group and one is the current one.
 */
 | {
    kind: "relative";
    groups: bigint;
}
/**
 * An absolute range. `endGroup` is the last group, inclusive; `endObject` further bounds
 * the last object in it, and its absence includes the whole end group.
 */
 | {
    kind: "absolute";
    startGroup: bigint;
    startObject: bigint;
    endGroup?: bigint;
    endObject?: bigint;
};
/**
 * Whether this is draft-20 or newer.
 *
 * Draft-20 replaced the Filter Type tag with up to four optional varints, where the number
 * present selects the meaning.
 */
export declare function isDraft20(version: IetfVersion): boolean;
/**
 * Whether this is draft-22 or newer.
 *
 * Draft-22 replaced the length-inferred field list with a Location Filter Type that names
 * the fields that follow, so the value carries no Length.
 */
export declare function isDraft22(version: IetfVersion): boolean;
/** Whether the Range Filters (draft-19) exist on this draft. */
export declare function hasRangeFilters(version: IetfVersion): boolean;
/**
 * Encode a filter as its raw parameter value, without the Length that frames it through
 * draft-21. Unfiltered encodes to zero bytes on draft-20 and draft-21.
 */
export declare function encode(filter: Filter, version: IetfVersion): Uint8Array;
/** Encode LOCATION_FILTER's value as it follows the parameter type from draft-17 on. */
export declare function encodeParam(filter: Filter, version: IetfVersion): Uint8Array;
/** Read LOCATION_FILTER's value as it follows the parameter type from draft-17 on. */
export declare function decodeParam(r: Reader, version: IetfVersion): Promise<Filter>;
/** Decode a filter from its raw parameter value, which must be consumed whole. */
export declare function decode(data: Uint8Array, version: IetfVersion): Filter;
/**
 * Read the tagged filter draft-14 carries inline in a SUBSCRIBE body, where the fields
 * following the tag have no length to delimit them.
 *
 * Every tag is read, including the absolute forms we do not serve. Rejecting one would tear
 * the session down over a filter the draft lets a subscriber send; what we do with it is
 * decided when the range is resolved.
 */
export declare function decodeInline(r: Reader): Promise<Filter>;
/**
 * A draft-20 fill: the backfill a subscriber asks for alongside its subscription.
 *
 * The publisher serves one whose range resolves to a single group, straight from the group
 * cache on a fetch stream. That covers the draft's own current-group join (a Next Object
 * subscription plus a `StartGroup=1` fill). Anything wider is refused by resetting the
 * fetch stream, the draft's fill-failure signal.
 */
export interface Fill {
    /**
     * The range to fill. `undefined` means the Location Filter was omitted, which inherits
     * the subscription's own filter; `unfiltered` (a zero length filter, or type 0x00 from
     * draft-22) means the whole track up to Largest Object.
     */
    filter?: Filter;
    /**
     * Whether the scope carried a Range Filter (0x25-0x28). Those narrow which objects pass,
     * which we do not implement, and serving the unfiltered range instead would deliver
     * objects the peer excluded. Never encoded; we send no range filters.
     */
    rangeFilters: boolean;
}
/**
 * Encode FILL_PARAMETERS, whose presence is what requests a backfill.
 *
 * The value is a nested parameter scope, encoded like a message's parameters.
 */
export declare function encodeFill(fill: Fill, version: IetfVersion): Uint8Array;
/** Decode FILL_PARAMETERS, returning the range it asks to fill. */
export declare function decodeFill(data: Uint8Array, version: IetfVersion): Fill;
//# sourceMappingURL=filter.d.ts.map