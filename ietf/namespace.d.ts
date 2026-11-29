import * as Path from "../path.ts";
import type { Reader, Writer } from "../stream.ts";
/** Convert the escaped moq-net path representation into IETF namespace tuple fields. */
export declare function toTuple(namespace: Path.Valid): string[];
/** Convert IETF namespace tuple fields into the escaped moq-net path representation. */
export declare function fromTuple(parts: string[]): Path.Valid;
/** Encode a moq-net namespace as an IETF namespace tuple. */
export declare function encode(w: Writer, namespace: Path.Valid): Promise<void>;
/** Decode an IETF namespace tuple into an escaped moq-net namespace. */
export declare function decode(r: Reader): Promise<Path.Valid>;
//# sourceMappingURL=namespace.d.ts.map