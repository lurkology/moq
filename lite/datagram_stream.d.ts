/** Compatibility helpers for browser WebTransport datagram stream shape changes. */
/** The max outgoing datagram payload size, or 0 when this transport cannot send datagrams. */
export declare function maxDatagramSize(quic: WebTransport): number;
/** Get a datagram reader, or undefined when this browser/transport does not expose one. */
export declare function datagramReader(quic: WebTransport): ReadableStreamDefaultReader<Uint8Array> | undefined;
/** Get a datagram writer, or undefined when this browser/transport does not expose one. */
export declare function datagramWriter(quic: WebTransport): WritableStreamDefaultWriter<Uint8Array> | undefined;
//# sourceMappingURL=datagram_stream.d.ts.map