import type * as Catalog from "@moq/hang/catalog";
import { type Getter, type Inputs, type Readonlys, Signal } from "@moq/signals";
import type { Broadcast } from "../broadcast";
/** Whether the renderer can display a text rendition's cue format. */
export declare function renderable(config: Catalog.TextConfig): boolean;
export type SourceInput = {
    broadcast: Getter<Broadcast | undefined>;
    target: Getter<string | undefined>;
};
type SourceOutput = {
    catalog: Signal<Catalog.Text | undefined>;
    available: Signal<Record<string, Catalog.TextConfig>>;
    track: Signal<string | undefined>;
    config: Signal<Catalog.TextConfig | undefined>;
};
/**
 * Selects a caption rendition from the catalog `text` section.
 *
 * Unlike audio/video there is no support probe and no automatic selection: captions are opt-in, so
 * nothing is chosen until `target` names a track. The {@link Renderer} consumes whatever it picks.
 */
export declare class Source {
    #private;
    readonly in: Readonlys<SourceInput>;
    readonly out: Readonlys<SourceOutput>;
    constructor(props?: Inputs<SourceInput>);
    close(): void;
}
export {};
//# sourceMappingURL=source.d.ts.map