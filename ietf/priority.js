/** Convert an IETF subscriber priority into the model's higher-first priority. */
export function fromWire(priority) {
    return 0xff - priority;
}
/** Convert the model's higher-first priority into an IETF subscriber priority. */
export function toWire(priority) {
    return 0xff - priority;
}
//# sourceMappingURL=priority.js.map