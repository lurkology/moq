/**
 * Puts one subscription's frames in timestamp order for the audio decoder.
 *
 * Groups go out newest-first, so a subscription's head (the groups the publisher still holds) arrives
 * after the live edge it was served alongside. Chrome's AudioDecoder stamps every output from its
 * first input, so decoding the head after the live edge shifts the rest of the track, and the ring,
 * anchored at the first decoded frame, cannot place the head anyway.
 *
 * A buffered subscription holds its head and releases it sorted. The head is complete once a newer
 * group than the first arrives, or once the first group alone runs past the floor: the ring could not
 * start playing before holding that much, so waiting for the head costs no startup latency. It is
 * also released once it spans the subscription's max delay, since nothing older is served. After
 * that, and throughout when not holding, a frame older than one already decoded is not admitted.
 */
export declare class Order<T extends {
    group: number;
    frame: {
        timestamp: number;
    };
}> {
    #private;
    /** Hold the head within the bounds `hold` reports, or pass each frame straight through. */
    constructor(hold: (() => {
        floor: number;
        maxDelay: number;
    }) | undefined);
    /** Accept a frame, returning the frames released for decoding, oldest first. */
    push(read: T): T[];
    /** Release the head as it stands, ending the hold: the track ended, or a gap or end cut it short. */
    flush(): T[];
    /** Whether a released frame is still in order for the decoder, recording it if so. */
    admit(read: T): boolean;
    /** Start the order over after the decoder resets, which restarts its output timestamps. */
    reset(): void;
}
//# sourceMappingURL=order.d.ts.map