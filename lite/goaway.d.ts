import type { Reader, Writer } from "../stream.ts";
import { Version } from "./version.ts";
export declare class Goaway {
    #private;
    uri: string;
    constructor(uri: string);
    encode(w: Writer, version: Version): Promise<void>;
    static decode(r: Reader, version: Version): Promise<Goaway>;
}
//# sourceMappingURL=goaway.d.ts.map