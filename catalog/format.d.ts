/** Track name for the uncompressed hang catalog (the `.json` track). */
export declare const TRACK = "catalog.json";
/** Track name for the DEFLATE-compressed hang catalog: the `.z` sibling of {@link TRACK}. */
export declare const TRACK_COMPRESSED = "catalog.json.z";
/** Recognized catalog format suffixes used in broadcast names. */
export declare const FORMATS: readonly ["hang", "msf"];
/** A catalog format advertised by a broadcast name suffix. */
export type Format = (typeof FORMATS)[number];
/** The catalog format assumed when a broadcast name has no recognized suffix. */
export declare const DEFAULT_FORMAT: Format;
/** Detect the catalog format from a broadcast name suffix, or `undefined` if the name has no recognized extension. */
export declare function detectFormat(name: string): Format | undefined;
//# sourceMappingURL=format.d.ts.map