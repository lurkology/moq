import type { Signal } from "@moq/signals";
export type Tab = "quality" | "captions" | "latency" | "stats";
/** Shared reactive UI chrome state, threaded through the control components. */
export interface UiState {
    chrome: Signal<boolean>;
    panel: Signal<boolean>;
    tab: Signal<Tab>;
}
//# sourceMappingURL=state.d.ts.map