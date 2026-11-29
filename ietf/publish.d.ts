import type * as Path from "../path.ts";
import type { Reader, Writer } from "../stream.ts";
import { type IetfVersion } from "./version.ts";
export declare class Publish {
    #private;
    static id: number;
    requestId: bigint;
    trackNamespace: Path.Valid;
    trackName: string;
    trackAlias: bigint;
    groupOrder: number;
    priority?: number;
    contentExists: boolean;
    largest: {
        groupId: bigint;
        objectId: bigint;
    } | undefined;
    forward: boolean;
    constructor({ requestId, trackNamespace, trackName, trackAlias, groupOrder, priority, contentExists, largest, forward, }: {
        requestId: bigint;
        trackNamespace: Path.Valid;
        trackName: string;
        trackAlias: bigint;
        groupOrder: number;
        priority?: number;
        contentExists: boolean;
        largest: {
            groupId: bigint;
            objectId: bigint;
        } | undefined;
        forward: boolean;
    });
    encode(w: Writer, version: IetfVersion): Promise<void>;
    static decode(r: Reader, version: IetfVersion): Promise<Publish>;
}
export declare class PublishOk {
    #private;
    static id: number;
    encode(w: Writer, _version: IetfVersion): Promise<void>;
    static decode(r: Reader, _version: IetfVersion): Promise<PublishOk>;
}
export declare class PublishError {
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
    static decode(r: Reader, _version: IetfVersion): Promise<PublishError>;
}
/** PUBLISH_DONE status codes this implementation distinguishes. Stable across drafts 14 through 22. */
export declare const PublishDoneStatus: {
    readonly INTERNAL_ERROR: 0;
    readonly TRACK_ENDED: 2;
    readonly UPDATE_FAILED: 8;
    /** Removed in draft-20, where 0x3 is unassigned. */
    readonly SUBSCRIPTION_ENDED: 3;
};
/** Whether a PUBLISH_DONE status ends the track cleanly rather than aborting it. */
export declare function publishDoneClean(statusCode: number, version: IetfVersion): boolean;
export declare class PublishDone {
    #private;
    static readonly id = 11;
    requestId: bigint | undefined;
    statusCode: number;
    /**
     * How many data streams the publisher opened for the subscription, fill streams included.
     * A hint: a peer may send 0 or the "unknown" sentinel regardless.
     */
    streamCount: bigint;
    reasonPhrase: string;
    constructor({ requestId, statusCode, streamCount, reasonPhrase, }: {
        requestId?: bigint;
        statusCode: number;
        streamCount?: bigint;
        reasonPhrase: string;
    });
    encode(w: Writer, version: IetfVersion): Promise<void>;
    static decode(r: Reader, version: IetfVersion): Promise<PublishDone>;
}
//# sourceMappingURL=publish.d.ts.map