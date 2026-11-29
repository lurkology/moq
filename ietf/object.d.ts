import { type Cursor, type Reader, Writer } from "../stream.ts";
import { Timescale, Timestamp } from "../time.ts";
import { type IetfVersion } from "./version.ts";
/** Whether the subgroup header carries FIRST_OBJECT: draft-18 and later, not drafts 14-17. */
export declare function hasFirstObjectBit(version: IetfVersion): boolean;
export interface GroupFlags {
    hasExtensions: boolean;
    hasSubgroup: boolean;
    hasSubgroupObject: boolean;
    hasEnd: boolean;
    hasPriority: boolean;
    /**
     * Whether this stream carries the subgroup from its first published object.
     *
     * A subgroup that starts partway through has a hole at the front, which moq-lite cannot
     * represent. Always true on the drafts that predate the FIRST_OBJECT bit (before
     * draft-18), where there is no such signal to read.
     */
    firstObject: boolean;
}
/**
 * STREAM_HEADER_SUBGROUP from moq-transport spec.
 * Used for stream-per-group delivery mode.
 */
export declare class Group {
    #private;
    flags: GroupFlags;
    trackAlias: bigint;
    groupId: number;
    subGroupId: number;
    publisherPriority: number;
    constructor({ trackAlias, groupId, subGroupId, publisherPriority, flags, }: {
        trackAlias: bigint;
        groupId: number;
        subGroupId: number;
        publisherPriority: number;
        flags: GroupFlags;
    });
    /**
     * Write the header, stream type first, in one write: a peer that classifies a stream from
     * its first read (imquic) drops a header split across several.
     */
    encode(w: Writer, version: IetfVersion): Promise<void>;
    /** Decode a SUBGROUP_HEADER. Pass `type` when the caller already read it to classify the stream. */
    static decode(r: Reader, version: IetfVersion, type?: number): Promise<Group>;
}
/** A moq-transport object inside a group stream. */
export declare class Frame {
    /** The object payload, or `undefined` for an end of group or end of track marker. */
    payload?: Uint8Array;
    /** The presentation timestamp carried in object properties, when present. */
    timestamp?: Timestamp;
    /**
     * An END_OF_TRACK marker: no object at or past its location exists. At object 0 its group
     * does not exist either, so the track ends at that group; later in a group it ends after it.
     */
    endOfTrack: boolean;
    constructor({ payload, timestamp, endOfTrack, }?: {
        payload?: Uint8Array;
        timestamp?: Timestamp;
        endOfTrack?: boolean;
    });
    /**
     * Encode this frame using the group flags and negotiated IETF version.
     *
     * `idDelta` is the first object's absolute Object ID and zero for every later one, so a
     * group whose head was trimmed by a filter still puts the true numbering on the wire.
     */
    encode(w: Writer, flags: GroupFlags, timescale: Timescale, version: IetfVersion, idDelta?: number): Promise<void>;
    /** Decode a frame using the group flags, at the cursor's negotiated IETF version. */
    static decode(c: Cursor, flags: GroupFlags, timescale: Timescale | undefined): Frame;
}
/** Where a {@link FetchFrame} sits in the track, and whether it opens the stream. */
export interface FetchPosition {
    /** The group's sequence number. */
    group: number;
    /** The object's id within that group. */
    object: number;
    /** Whether this is the stream's first object, which is what carries the absolute ids. */
    first: boolean;
}
/**
 * A moq-transport object inside a fetch stream, which a publisher writes to serve a fill.
 *
 * The first object carries its absolute Group and Object IDs plus the priority; every later
 * one inherits them and increments the Object ID, so only the properties and the payload go
 * on the wire. A fetch object has no status field: a zero payload length is simply an empty
 * object.
 */
export declare class FetchFrame {
    /** The object payload. */
    payload: Uint8Array;
    /** The presentation timestamp carried in object properties, when present. */
    timestamp?: Timestamp;
    constructor({ payload, timestamp }: {
        payload: Uint8Array;
        timestamp?: Timestamp;
    });
    /** Encode this object at `position`, stamping it in the track's timescale. */
    encode(w: Writer, position: FetchPosition, timescale: Timescale, version: IetfVersion): Promise<void>;
}
//# sourceMappingURL=object.d.ts.map