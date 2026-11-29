import { type Getter, type Inputs, type Readonlys, Signal } from "@moq/signals";
import type { Decoder } from "./decoder";
export type EmitterInput = {
    volume: Getter<number>;
    muted: Getter<boolean>;
    paused: Getter<boolean>;
};
/** Constructor properties for {@link Emitter}. */
export type EmitterProps = Inputs<EmitterInput> & {
    /** Decoder supplying PCM. */
    source: Decoder;
};
type EmitterOutput = {
    enabled: Signal<boolean>;
};
export declare class Emitter {
    #private;
    readonly source: Decoder;
    readonly in: Readonlys<EmitterInput>;
    readonly out: Readonlys<EmitterOutput>;
    constructor(props: EmitterProps);
    close(): void;
}
export {};
//# sourceMappingURL=emitter.d.ts.map