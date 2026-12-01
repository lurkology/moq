import { Time } from "@moq/net";
export declare class AudioRingBuffer {
    #private;
    readonly rate: number;
    readonly channels: number;
    constructor(props: {
        rate: number;
        channels: number;
        latency: Time.Milli;
        buffered?: boolean;
    });
    get stalled(): boolean;
    get timestamp(): Time.Micro;
    /** The media timestamp of the next sample out, which a stretch under way plays behind what it has read. */
    get emitting(): Time.Micro;
    /** Whether an insert has anchored the indices since creation or the last reset. */
    get anchored(): boolean;
    get length(): number;
    get capacity(): number;
    resize(latency: Time.Milli): void;
    write(timestamp: Time.Micro, data: Float32Array[]): void;
    /**
     * Drop buffered samples at or after `timestamp`, keeping whatever is already due.
     *
     * A successor track overwrites the slots its own samples land on, but anything the previous
     * track wrote beyond them would otherwise still play once the successor runs out.
     */
    truncate(timestamp: Time.Micro): void;
    /**
     * Move the playhead to `timestamp` when it is further than `tolerance` from it: skip ahead to a later one, or
     * hold in silence until an earlier one comes due. A hold never deepens the ring past its capacity, which the
     * overflow path would skip straight back off.
     */
    align(timestamp: Time.Micro, tolerance: Time.Micro, rate?: number): void;
    reset(): void;
    /** Samples played off the clock's debt so far, past what the slew read. */
    get gained(): number;
    read(output: Float32Array[]): number;
}
//# sourceMappingURL=ring-buffer.d.ts.map