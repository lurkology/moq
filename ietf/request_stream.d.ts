import type { Stream } from "../stream.ts";
import { type IetfVersion } from "./version.ts";
/** Whether the draft treats the requester finishing its messages as cancellation. */
export declare function finCancels(version: IetfVersion): boolean;
/** Wait for request cancellation, including STOP_SENDING after a clean requester FIN. */
export declare function cancelled(stream: Stream, version: IetfVersion): Promise<void>;
//# sourceMappingURL=request_stream.d.ts.map