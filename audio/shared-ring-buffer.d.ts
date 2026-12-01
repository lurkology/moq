import { Time } from "@moq/net";
export interface SharedRingBufferInit {
    channels: number;
    capacity: number;
    rate: number;
    samples: SharedArrayBuffer;
    control: SharedArrayBuffer;
    state: SharedArrayBuffer;
    buffered: boolean;
}
/**
 * Allocate the shared memory for a ring holding at least `capacity` samples per channel.
 *
 * The capacity is rounded up to a power of two so `slot` can mask instead of taking a
 * remainder; read `init.capacity` back rather than assuming the requested value.
 */
export declare function allocSharedRingBuffer(channels: number, capacity: number, rate: number, buffered?: boolean): SharedRingBufferInit;
export declare class SharedRingBuffer {
    #private;
    readonly channels: number;
    readonly capacity: number;
    readonly rate: number;
    readonly buffered: boolean;
    readonly init: SharedRingBufferInit;
    /**
     * Wrap the shared memory described by `init`.
     *
     * Pass `previous` in the worklet when this ring replaces one already being read. `resize`
     * snapshots the playhead on the main thread and hands the replacement over by message, so the
     * reader keeps draining the old ring in the meantime. Carrying its cursor across means those
     * samples are not played twice.
     */
    constructor(init: SharedRingBufferInit, previous?: SharedRingBuffer);
    /**
     * Insert audio samples at the given timestamp.
     * Main thread only. Handles out-of-order writes, gap filling, and overflow.
     */
    insert(timestamp: Time.Micro, data: Float32Array[]): void;
    /** Samples played off the clock's debt so far, past what the slew read, wrapping at 2^32. Main thread only. */
    get gained(): number;
    read(output: Float32Array[]): number;
    /**
     * Update the target latency in samples. Main thread only.
     *
     * Buffered, a deeper floor parks playback until it refills. Live, the depth isn't held to it: the
     * clock alignment moves the playhead when it strays, and the floor only decides when a stalled ring
     * starts again and where an overfull one skips back to.
     */
    setLatency(samples: number): void;
    /**
     * Move the playhead to `timestamp` when it is further than `tolerance` from it: skip ahead to a later one, or
     * hold in silence until an earlier one comes due. A hold never deepens the ring past LATENCY and its headroom,
     * which the reader would skip straight back off. Main thread only.
     */
    align(timestamp: Time.Micro, tolerance: Time.Micro, rate?: number): void;
    /**
     * Drop buffered samples at or after `timestamp`, keeping whatever is already due.
     * Main thread only.
     *
     * A successor track overwrites the slots its own samples land on, but anything the previous
     * track wrote beyond them would otherwise still play once the successor runs out.
     */
    truncate(timestamp: Time.Micro): void;
    /**
     * Flush buffered samples and re-stall, ready to anchor the next utterance (buffered mode).
     * Main thread only. The worklet reader sees STALLED and stops until the next insert.
     */
    reset(): void;
    /**
     * Allocate a new ring with `newCapacity` samples and copy the unread window
     * [READ, WRITE) plus control state into it. Used when growing capacity so
     * we don't drop buffered audio. If `newCapacity` is smaller than the unread
     * span, the oldest samples are truncated.
     *
     * Main thread only. `resize()` reads from the source `SharedRingBuffer` and
     * writes into a freshly allocated buffer from `allocSharedRingBuffer`, so it
     * relies on the same invariant as `insert()`: no concurrent main-thread
     * writers. The AudioWorklet reader is tolerated via the CAS discipline used
     * by READ/WRITE elsewhere.
     */
    resize(newCapacity: number): SharedRingBuffer;
    /**
     * Current playback timestamp derived from READ position.
     *
     * Main thread only, and stateful: it advances the unwrapped read position, so it has to be
     * polled rather than sampled once. See `#position`.
     */
    get timestamp(): Time.Micro;
    /** Where the next sample out comes from and the timeline it's on, to record what it renders. AudioWorklet only. */
    get cursor(): {
        read: number;
        timeline: number;
    };
    /** The timeline the ring is on, which a re-anchor moves to the next. */
    get timeline(): number;
    /**
     * The media timestamp of a read position the reader reported, on the current timeline, between two samples if it
     * lies there. Main thread only.
     */
    timestampOf(read: number): Time.Micro;
    /** Whether an insert has anchored the ring since it was created or reset. Main thread only. */
    get anchored(): boolean;
    /** Whether the buffer is stalled (waiting to fill). */
    get stalled(): boolean;
    /**
     * Number of buffered samples (WRITE - READ).
     *
     * Non-atomic: WRITE and READ are loaded separately, so a concurrent
     * writer/reader can make the two loads inconsistent. Intended for
     * tests and diagnostics, not control-flow decisions.
     */
    get length(): number;
}
//# sourceMappingURL=shared-ring-buffer.d.ts.map