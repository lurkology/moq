declare const OBSERVED: readonly ["show", "details"];
type Observed = (typeof OBSERVED)[number];
export type Show = "always" | "warning" | "error" | "never";
export default class MoqWatchSupport extends HTMLElement {
    #private;
    static observedAttributes: readonly ["show", "details"];
    constructor();
    connectedCallback(): void;
    disconnectedCallback(): void;
    attributeChangedCallback(name: Observed, _oldValue: string | null, newValue: string | null): void;
    get show(): Show;
    set show(show: Show);
    get details(): boolean;
    set details(details: boolean);
}
declare global {
    interface HTMLElementTagNameMap {
        "moq-watch-support": MoqWatchSupport;
    }
}
export {};
//# sourceMappingURL=element.d.ts.map