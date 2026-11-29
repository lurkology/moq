import type { Effect } from "@moq/signals";
import type MoqWatch from "../../element";
import type { UiState } from "../state";
/**
 * Compact status pill. Shows a pulsing dot + LIVE when streaming, plus the
 * current buffer latency. Clicking jumps to the Latency tab.
 */
export declare function liveBadge(parent: Effect, watch: MoqWatch, state: UiState): HTMLElement;
//# sourceMappingURL=live-badge.d.ts.map