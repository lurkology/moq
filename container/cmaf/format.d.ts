import type { Format as ContainerFormat } from "../format";
import type { Frame } from "../types";
import { type InitSegment } from "./decode";
/** CMAF container format: decodes each MoQ frame as a moof+mdat fragment using the parsed init segment. */
export declare class Format implements ContainerFormat {
    #private;
    /** Create a format bound to the given parsed init segment (timescale, codec defaults). */
    constructor(init: InitSegment);
    /** Decode one CMAF fragment into its media frames. */
    decode(frame: Uint8Array): Frame[];
}
//# sourceMappingURL=format.d.ts.map