import type { Reader, Writer } from "../stream.ts";
import { Timescale } from "../time.ts";
import { type IetfVersion } from "./version.ts";
/**
 * DEFAULT_PUBLISHER_GROUP_ORDER's descending value: the newest group first, which is what
 * we serve, matching moq-lite.
 */
export declare const DESCENDING = 2;
export interface Properties {
    timescale?: Timescale;
    priority?: number;
    groupOrder?: number;
}
export declare function encode(w: Writer, properties: Properties, version: IetfVersion): Promise<void>;
export declare function decode(r: Reader, version: IetfVersion): Promise<Properties>;
//# sourceMappingURL=properties.d.ts.map