const decoder = new TextDecoder("utf-8", { fatal: true });
/** Decode a protocol string, rejecting bytes that are not valid UTF-8. */
export function decodeUtf8(buffer) {
    return decoder.decode(buffer);
}
//# sourceMappingURL=utf8.js.map