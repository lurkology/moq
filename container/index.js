/* @ts-self-types="./index.d.ts" */
/**
 * Per-frame container formats (timestamp plus codec bitstream): the legacy varint
 * container, CMAF (fMP4), and LOC, with consumers and producers to read/write them.
 *
 * @module
 */
import * as Loc_1 from "@moq/loc";
export { Loc_1 as Loc };
import * as Cmaf_1 from "./cmaf";
export { Cmaf_1 as Cmaf };
export { Consumer } from "./consumer";
import * as Legacy_1 from "./legacy";
export { Legacy_1 as Legacy };
export { trackInfo } from "./track";
export * from "./types";
//# sourceMappingURL=index.js.map