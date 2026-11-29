import type { Drain } from "../connection/goaway.ts";
import { Reader, type Writer } from "../stream.ts";
import { type IetfVersion } from "./version.ts";
export declare class GoAway {
    #private;
    static id: number;
    newSessionUri: string;
    timeout: bigint;
    constructor({ newSessionUri, timeout }: {
        newSessionUri: string;
        timeout?: bigint;
    });
    encode(w: Writer, version: IetfVersion): Promise<void>;
    static decode(r: Reader, version: IetfVersion): Promise<GoAway>;
    /**
     * Decode a body the caller already unframed, as the draft-14 to -16 control stream
     * adapter does before routing a message.
     */
    static decodeBody(body: Uint8Array, version: IetfVersion): Promise<GoAway>;
    /** The drain signal this message carries. A zero timeout is the wire saying "none". */
    drain(): Drain;
}
//# sourceMappingURL=goaway.d.ts.map