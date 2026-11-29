import type { Effect } from "@moq/signals";
import type MoqWatch from "../../element";
/**
 * CC button toggling captions on and off.
 *
 * Hidden entirely when the broadcast publishes no text renditions, so a caption-less stream gets no
 * dead control. Toggling on selects the first rendition; the Captions tab in the settings panel is
 * where a viewer picks between several.
 */
export declare function captionsButton(parent: Effect, watch: MoqWatch): HTMLElement;
//# sourceMappingURL=captions-button.d.ts.map