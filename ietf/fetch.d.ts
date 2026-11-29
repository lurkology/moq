import { type Reader, Writer } from "../stream.ts";
import { type IetfVersion } from "./version.ts";
/**
 * The header that begins a fetch stream (draft-20 section 11.4.4), naming the request it
 * answers. Written by the publisher when serving a subscription's fill.
 */
export declare class FetchHeader {
    /** The uni stream type, not a control message id. */
    static type: number;
    /** The SUBSCRIBE (or FETCH) request this stream carries objects for. */
    requestId: bigint;
    constructor({ requestId }: {
        requestId: bigint;
    });
    /** Write the stream type and the header in one write, like a subgroup header. */
    encode(w: Writer, version: IetfVersion): Promise<void>;
    /** Read the header, with the stream type already consumed. */
    static decode(r: Reader, _version: IetfVersion): Promise<FetchHeader>;
}
/**
 * A FETCH request. We serve none, so only what a refusal needs is kept; the rest is
 * decoded so a legal request is refused rather than breaking the stream.
 */
export declare class Fetch {
    #private;
    static id: number;
    requestId: bigint;
    constructor({ requestId }: {
        requestId: bigint;
    });
    encode(w: Writer, _version: IetfVersion): Promise<void>;
    static decode(r: Reader, version: IetfVersion): Promise<Fetch>;
}
export declare class FetchOk {
    #private;
    static id: number;
    requestId: bigint | undefined;
    constructor({ requestId }: {
        requestId?: bigint;
    });
    encode(w: Writer, _version: IetfVersion): Promise<void>;
    static decode(r: Reader, _version: IetfVersion): Promise<FetchOk>;
}
export declare class FetchError {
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
    static decode(r: Reader, _version: IetfVersion): Promise<FetchError>;
}
export declare class FetchCancel {
    #private;
    static id: number;
    requestId: bigint;
    constructor({ requestId }: {
        requestId: bigint;
    });
    encode(w: Writer, _version: IetfVersion): Promise<void>;
    static decode(r: Reader, _version: IetfVersion): Promise<FetchCancel>;
}
//# sourceMappingURL=fetch.d.ts.map