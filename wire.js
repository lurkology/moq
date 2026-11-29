const views = new WeakMap();
/** Register the package-private view for a handle. */
export function registerWire(handle, view) {
    views.set(handle, view);
}
/** Replace selected operations on a broadcast's package-private view. */
export function overrideBroadcastWire(handle, overrides) {
    const view = views.get(handle);
    if (!view)
        throw new Error("broadcast has no wire view");
    views.set(handle, { ...view, ...overrides });
}
/** Return the package-private view for a handle. */
export function wireOf(handle) {
    const view = views.get(handle);
    if (!view)
        throw new Error("handle has no wire view");
    return view;
}
let makeTrack;
/** Install the private Track.Consumer constructor. */
export function registerTrackConsumer(factory) {
    makeTrack = factory;
}
/** Create a track handle backed by a broadcast's private wire view. */
export function trackOf(name, source) {
    if (!makeTrack)
        throw new Error("track module is not loaded");
    return makeTrack(name, wireOf(source));
}
//# sourceMappingURL=wire.js.map