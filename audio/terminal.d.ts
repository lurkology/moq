import type { Time } from "@moq/net";
interface SampleSpan {
    readonly timestamp: number;
    readonly sampleRate: number;
    readonly numberOfFrames: number;
}
interface Update {
    readonly discontinuity: number;
    readonly group: number;
    readonly end?: Time.Micro;
    readonly frame?: {
        readonly timestamp: Time.Micro;
    };
}
/** The portion of decoded audio that belongs to the source timeline. */
export interface DecodedSpan {
    /** Source timestamp of the first retained frame. */
    readonly timestamp: Time.Micro;
    /** Decoded frames to skip before copying. */
    readonly frameOffset: number;
    /** Decoded frames to retain after the offset. */
    readonly frames: number;
}
/** Track codec epochs and map decoded output onto the source timeline. */
export declare class Terminal {
    #private;
    /** The exclusive source endpoint most recently received. */
    get end(): Time.Micro | undefined;
    /** Take `count` for seen without starting a new epoch: the timeline ran on past what it marks. */
    carry(count: number): void;
    /** The count last applied. */
    get discontinuity(): number;
    /** Reset state for a new container consumer with Opus pre-skip in 48 kHz frames. */
    clear(preSkip?: number): void;
    /** Apply one ordered consumer result and report whether its codec epoch changed. */
    update(next: Update): boolean;
    /** Remove codec pre-skip and terminal padding from one decoded sample. */
    span(sample: SampleSpan): DecodedSpan;
}
export {};
//# sourceMappingURL=terminal.d.ts.map