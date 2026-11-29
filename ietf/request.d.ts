import type { Reader, Writer } from "../stream.ts";
import { Parameters } from "./parameters.ts";
import { type IetfVersion } from "./version.ts";
export declare class MaxRequestId {
    #private;
    static id: number;
    requestId: bigint;
    constructor({ requestId }: {
        requestId: bigint;
    });
    encode(w: Writer, _version: IetfVersion): Promise<void>;
    static decode(r: Reader, _version: IetfVersion): Promise<MaxRequestId>;
}
export declare class RequestsBlocked {
    #private;
    static id: number;
    requestId: bigint;
    constructor({ requestId }: {
        requestId: bigint;
    });
    encode(w: Writer, _version: IetfVersion): Promise<void>;
    static decode(r: Reader, _version: IetfVersion): Promise<RequestsBlocked>;
}
export declare class RequestOk {
    #private;
    static id: number;
    requestId: bigint | undefined;
    parameters: Parameters;
    constructor({ requestId, parameters }: {
        requestId?: bigint;
        parameters?: Parameters;
    });
    encode(w: Writer, version: IetfVersion): Promise<void>;
    static decode(r: Reader, version: IetfVersion): Promise<RequestOk>;
}
export declare class RequestError {
    #private;
    static id: number;
    requestId: bigint | undefined;
    errorCode: number;
    reasonPhrase: string;
    retryInterval: bigint;
    constructor({ requestId, errorCode, reasonPhrase, retryInterval, }: {
        requestId?: bigint;
        errorCode: number;
        reasonPhrase: string;
        retryInterval?: bigint;
    });
    encode(w: Writer, version: IetfVersion): Promise<void>;
    static decode(r: Reader, version: IetfVersion): Promise<RequestError>;
}
//# sourceMappingURL=request.d.ts.map