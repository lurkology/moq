/** Compatibility helpers for browser WebTransport datagram stream shape changes. */
function datagrams(quic) {
    return quic.datagrams;
}
/** The max outgoing datagram payload size, or 0 when this transport cannot send datagrams. */
export function maxDatagramSize(quic) {
    const size = datagrams(quic)?.maxDatagramSize;
    return typeof size === "number" && size > 0 ? size : 0;
}
/** Get a datagram reader, or undefined when this browser/transport does not expose one. */
export function datagramReader(quic) {
    const readable = datagrams(quic)?.readable;
    if (!readable) {
        console.warn("datagram receive disabled: WebTransport datagrams.readable is unavailable");
        return undefined;
    }
    try {
        return readable.getReader();
    }
    catch (err) {
        console.warn("datagram receive disabled: failed to open WebTransport datagram reader", err);
        return undefined;
    }
}
/** Get a datagram writer, or undefined when this browser/transport does not expose one. */
export function datagramWriter(quic) {
    const stream = datagrams(quic);
    if (!stream || maxDatagramSize(quic) === 0)
        return undefined;
    try {
        const writable = typeof stream.createWritable === "function" ? stream.createWritable() : stream.writable;
        if (!writable) {
            console.warn("datagram send disabled: WebTransport datagram writable stream is unavailable");
            return undefined;
        }
        return writable.getWriter();
    }
    catch (err) {
        console.warn("datagram send disabled: failed to open WebTransport datagram writer", err);
        return undefined;
    }
}
//# sourceMappingURL=datagram_stream.js.map