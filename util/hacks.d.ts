/** True when running in Chrome, used to work around https://issues.chromium.org/issues/40504498. */
export declare const isChrome: boolean;
/** True when running in Firefox, used to work around https://bugzilla.mozilla.org/show_bug.cgi?id=1967793. */
export declare const isFirefox: boolean;
/**
 * True when running in Safari, whose `hardwareAcceleration` hint we can't trust.
 * Chrome carries `Safari` in its user agent too, so exclude it.
 */
export declare const isSafari: boolean;
//# sourceMappingURL=hacks.d.ts.map