/* @ts-self-types="./format.d.ts" */
import { decodeDataSegment } from "./decode";
/** CMAF container format: decodes each MoQ frame as a moof+mdat fragment using the parsed init segment. */
export class Format {
    #init;
    /** Create a format bound to the given parsed init segment (timescale, codec defaults). */
    constructor(init) {
        this.#init = init;
    }
    /** Decode one CMAF fragment into its media frames. */
    decode(frame) {
        return decodeDataSegment(frame, this.#init).map((s) => ({
            payload: s.data,
            timestamp: s.timestamp,
            keyframe: s.keyframe,
            duration: s.duration,
        }));
    }
}
//# sourceMappingURL=format.js.map