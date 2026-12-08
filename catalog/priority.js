/* @ts-self-types="./priority.d.ts" */
// Defined in one place so the relative ordering stays consistent.
/** Delivery priority per track kind; higher is sent first. */
export const PRIORITY = {
    // Under audio: on a congested link, Cloudflare's relay never resumes the audio group a catalog group
    // preempts, and one goes out every second.
    catalog: 70,
    text: 90,
    audio: 80,
    video: 60,
};
//# sourceMappingURL=priority.js.map