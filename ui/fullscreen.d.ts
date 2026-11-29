import type { Effect } from "@moq/signals";
export interface Fullscreen {
    /** Whether the player is currently maximized (real or pseudo fullscreen). */
    active(): boolean;
    /** Enter if windowed, exit if fullscreen. Must run inside a user gesture. */
    toggle(): void;
    /** Subscribe to state changes; returns an unsubscribe function. */
    onChange(fn: () => void): () => void;
}
/**
 * @param parent Effect that owns the document listeners (auto-removed on cleanup).
 * @param player The shadow container to maximize.
 */
export declare function createFullscreen(parent: Effect, player: HTMLElement): Fullscreen;
//# sourceMappingURL=fullscreen.d.ts.map