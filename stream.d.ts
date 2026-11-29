import type { IetfVersion } from "./ietf/version.ts";
import { type Version as LiteVersion } from "./lite/version.ts";
import { U64 } from "./util/u64.ts";
/**
 * Options handed to the transport for one outgoing stream.
 *
 * `waitUntilAvailable` waits for the peer's concurrent stream limit to free a slot instead
 * of rejecting with a `QuotaExceededError`, which is what we want for the streams a session
 * opens occasionally. `@types/web` doesn't declare it yet, hence the intersection.
 */
export declare function sendOptions(options?: OpenOptions): WebTransportSendStreamOptions & {
    waitUntilAvailable?: boolean;
};
/**
 * The version a stream's bytes follow: a moq-transport draft or a moq-lite draft. Required on
 * every stream so the varint form never defaults silently; a stream opened before negotiation
 * names the version its handshake is encoded with.
 */
export type StreamVersion = IetfVersion | LiteVersion;
/** The moq-transport draft a stream follows, or undefined on moq-lite, whose stream codes are the same on every draft. */
export declare function asIetf(version: StreamVersion): IetfVersion | undefined;
/** Encode one varint in the form `version` uses, for a body written outside a {@link Writer}. */
export declare function encodeVarint(v: number | bigint, version: StreamVersion): Uint8Array;
/** The parts joined into one buffer, so they can go out in one write. */
export declare function concat(parts: Uint8Array[]): Uint8Array;
/**
 * The `WebTransportSendStream` that every outgoing stream is, narrowed to the one attribute
 * this package uses. The DOM types available here still describe them as plain
 * `WritableStream`s, so the interface has to be named structurally.
 *
 * `sendOrder` is optional because it is absent until set, and stays absent on an
 * implementation that doesn't carry the interface at all.
 *
 * @see https://www.w3.org/TR/webtransport/#webtransportsendstream
 */
export type SendStream = WritableStream<Uint8Array> & {
    sendOrder?: number;
};
/** Options for opening an outgoing stream. */
export interface OpenOptions {
    /** The negotiated version, which selects the varint encoding. */
    version: StreamVersion;
    /**
     * The transport send order, where HIGHER values are transmitted first.
     * Left to the transport's default when unset.
     */
    sendOrder?: number;
    /**
     * Reject if the peer hasn't freed a stream slot within this many milliseconds. Defaults
     * to 10s. There is no way to wait indefinitely: a peer can advertise a stream limit of
     * zero and never raise it, so every open needs a way out.
     */
    timeout?: number;
    /**
     * Ask the transport to wait for a stream slot rather than failing when the peer's
     * concurrent stream limit is exhausted. Defaults to true.
     *
     * Set it false on a path that opens streams faster than the peer can retire them. The
     * transport queues the opens it can't satisfy and serves them in order, with no way to
     * cancel one, so waiting there spends returning credit on whatever was requested first
     * rather than on what matters now.
     */
    waitUntilAvailable?: boolean;
}
/** Options for {@link Writer.tryOpen}. */
export interface TryOpenOptions extends OpenOptions {
    /** Give up once this resolves. */
    cancel: Promise<void>;
}
export declare class Stream {
    reader: Reader;
    writer: Writer;
    /** Wrap the two halves of a transport stream. */
    constructor(props: {
        writable: WritableStream<Uint8Array>;
        readable: ReadableStream<Uint8Array>;
        version: StreamVersion;
    });
    /** Pair halves that were opened separately, as the SETUP exchange does. */
    constructor(props: {
        writer: Writer;
        reader: Reader;
    });
    static accept(quic: WebTransport, version: StreamVersion): Promise<Stream | undefined>;
    /**
     * Open an outgoing bidirectional stream.
     * @param quic - The session to open it on
     * @param options - The version its varints encode with, and the send order ranking it
     *   against the session's other streams
     */
    static open(quic: WebTransport, options: OpenOptions): Promise<Stream>;
    close(): void;
    abort(reason: Error): void;
}
export declare class Reader {
    #private;
    version: StreamVersion;
    constructor(stream: ReadableStream<Uint8Array>, buffer: Uint8Array | undefined, version: StreamVersion);
    constructor(stream: undefined, buffer: Uint8Array, version: StreamVersion);
    /**
     * Run a synchronous decode over the buffered bytes and consume what it read.
     *
     * Returns undefined and consumes nothing when the decode ran past the buffered bytes, so a
     * caller can drain every complete message already here without waiting on the stream.
     */
    tryDecode<T extends NonNullable<unknown>>(decode: (c: Cursor) => T): T | undefined;
    /** Run a synchronous decode, filling from the stream until it has the bytes it needs. */
    decode<T>(decode: (c: Cursor) => T): Promise<T>;
    /** Like {@link decode}, but returns undefined if the stream ends cleanly first. */
    decodeMaybe<T>(decode: (c: Cursor) => T): Promise<T | undefined>;
    read(size: number): Promise<Uint8Array>;
    readAll(): Promise<Uint8Array>;
    discard(): Promise<void>;
    string(): Promise<string>;
    bool(): Promise<boolean>;
    u8(): Promise<number>;
    u16(): Promise<number>;
    u53(): Promise<number>;
    u62(): Promise<bigint>;
    /** Like {@link u62}, but leaves the varint buffered, so a stream's type can be read twice. */
    peekU62(): Promise<bigint>;
    varint(): Promise<U64>;
    done(): Promise<boolean>;
    stop(reason: unknown): void;
    get closed(): Promise<void>;
}
/** The stream ended cleanly partway through a read. */
export declare class UnexpectedEnd extends Error {
    constructor();
}
/**
 * A synchronous view over a {@link Reader}'s buffered bytes, handed to {@link Reader.decode}.
 *
 * A read past the buffered bytes throws an internal signal that the Reader catches: it consumes
 * nothing, fills, and runs the decode again from the start. A decode must therefore not mutate
 * anything before its last read, must not swallow what it throws, and must read at least a byte.
 */
export declare class Cursor {
    #private;
    readonly version: StreamVersion;
    constructor(buffer: Uint8Array, version: StreamVersion);
    /** How many bytes have been read. */
    get offset(): number;
    /** How many buffered bytes are left to read. */
    get remaining(): number;
    /**
     * Decode the next `size` bytes on their own. Running past them, or leaving any unread, is
     * malformed rather than a reason to wait for more.
     */
    exact<T>(size: number, decode: (c: Cursor) => T): T;
    /** Read `size` bytes, as a view onto the buffer rather than a copy. */
    read(size: number): Uint8Array;
    string(): string;
    bool(): boolean;
    u8(): number;
    u16(): number;
    /** Read a varint as a `number`, throwing if it is above `Number.MAX_SAFE_INTEGER`. */
    u53(): number;
    /** Read a varint as a bigint. A leading-ones varint may exceed 62 bits. */
    u62(): bigint;
    /** Read a varint. */
    varint(): U64;
}
export declare class Writer {
    #private;
    version: StreamVersion;
    constructor(stream: WritableStream<Uint8Array>, version: StreamVersion);
    /**
     * Rank this stream against the session's others, where HIGHER values are sent first.
     *
     * A send order only schedules the local end, so a stream the peer opened has to be ranked
     * here rather than at the peer's {@link open}.
     *
     * The spec makes `sendOrder` a settable attribute on every {@link SendStream}. Where the
     * interface isn't implemented (Chrome as of writing, a mock, a polyfill) this just sets an
     * ignored property, the same way an ignored `sendOrder` option does at {@link open}.
     */
    setPriority(sendOrder: number): void;
    bool(v: boolean): Promise<void>;
    u8(v: number): Promise<void>;
    u16(v: number): Promise<void>;
    i32(v: number): Promise<void>;
    u53(v: number): Promise<void>;
    u62(v: bigint): Promise<void>;
    varint(v: U64): Promise<void>;
    write(v: Uint8Array): Promise<void>;
    string(str: string): Promise<void>;
    close(): void;
    get closed(): Promise<void>;
    reset(reason: unknown): void;
    /** Run `f` against a Writer that buffers in memory, returning everything it wrote as one chunk. */
    static collect(version: StreamVersion, f: (w: Writer) => Promise<void>): Promise<Uint8Array>;
    /**
     * Open an outgoing unidirectional stream.
     * @param quic - The session to open it on
     * @param options - The version its varints encode with, and the send order ranking it
     *   against the session's other streams
     */
    static open(quic: WebTransport, options: OpenOptions): Promise<Writer>;
    /**
     * Like {@link Writer.open}, but gives up when `cancel` settles or `timeout` elapses,
     * returning undefined so the caller can drop whatever it meant to send. A stream that
     * opens after that is reset rather than leaked. A real transport failure still throws.
     *
     * Worth using even with `waitUntilAvailable: false`, since an implementation may park
     * an over-limit open instead of rejecting it.
     */
    static tryOpen(quic: WebTransport, options: TryOpenOptions): Promise<Writer | undefined>;
}
export declare class Readers {
    #private;
    constructor(quic: WebTransport, version: StreamVersion);
    next(): Promise<Reader | undefined>;
    close(): void;
}
//# sourceMappingURL=stream.d.ts.map