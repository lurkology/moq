/**
 * Branded time types (nanoseconds, microseconds, milliseconds, seconds) with conversions,
 * plus {@link Timescale} and {@link Timestamp} for presentation timing.
 *
 * @module
 */
/** A duration in nanoseconds, branded so it can't be mixed with other units. */
export type Nano = number & {
    readonly _brand: "nano";
};
/** Constructors, conversions, and arithmetic for {@link Nano} values. */
export declare const Nano: ((value: number) => Nano) & {
    zero: Nano;
    fromMicro: (us: Micro) => Nano;
    fromMilli: (ms: Milli) => Nano;
    fromSecond: (s: Second) => Nano;
    toMicro: (ns: Nano) => Micro;
    toMilli: (ns: Nano) => Milli;
    toSecond: (ns: Nano) => Second;
    now: () => Nano;
    add: (a: Nano, b: Nano) => Nano;
    sub: (a: Nano, b: Nano) => Nano;
    mul: (a: Nano, b: number) => Nano;
    div: (a: Nano, b: number) => Nano;
    max: (a: Nano, b: Nano) => Nano;
    min: (a: Nano, b: Nano) => Nano;
};
/** A duration in microseconds, branded so it can't be mixed with other units. */
export type Micro = number & {
    readonly _brand: "micro";
};
/** Constructors, conversions, and arithmetic for {@link Micro} values. */
export declare const Micro: ((value: number) => Micro) & {
    zero: Micro;
    fromNano: (ns: Nano) => Micro;
    fromMilli: (ms: Milli) => Micro;
    fromSecond: (s: Second) => Micro;
    toNano: (us: Micro) => Nano;
    toMilli: (us: Micro) => Milli;
    toSecond: (us: Micro) => Second;
    now: () => Micro;
    add: (a: Micro, b: Micro) => Micro;
    sub: (a: Micro, b: Micro) => Micro;
    mul: (a: Micro, b: number) => Micro;
    div: (a: Micro, b: number) => Micro;
    max: (a: Micro, b: Micro) => Micro;
    min: (a: Micro, b: Micro) => Micro;
};
/** A duration in milliseconds, branded so it can't be mixed with other units. */
export type Milli = number & {
    readonly _brand: "milli";
};
/** Constructors, conversions, and arithmetic for {@link Milli} values. */
export declare const Milli: ((value: number) => Milli) & {
    zero: Milli;
    fromNano: (ns: Nano) => Milli;
    fromMicro: (us: Micro) => Milli;
    fromSecond: (s: Second) => Milli;
    toNano: (ms: Milli) => Nano;
    toMicro: (ms: Milli) => Micro;
    toSecond: (ms: Milli) => Second;
    now: () => Milli;
    add: (a: Milli, b: Milli) => Milli;
    sub: (a: Milli, b: Milli) => Milli;
    mul: (a: Milli, b: number) => Milli;
    div: (a: Milli, b: number) => Milli;
    max: (a: Milli, b: Milli) => Milli;
    min: (a: Milli, b: Milli) => Milli;
};
/** Units per second for a {@link Timestamp}'s value, e.g. `1000` for milliseconds. */
export type Timescale = number & {
    readonly _brand: "timescale";
};
/**
 * Named timescales and a checked constructor.
 *
 * Units per second must be a safe integer ≥ 1. JavaScript numbers are exact only
 * through `Number.MAX_SAFE_INTEGER` (`2^53 - 1`); the wire varint range goes
 * to `2^62 - 1`, which Rust accepts and this constructor refuses.
 */
export declare const Timescale: ((unitsPerSecond: number) => Timescale) & {
    /** One unit per second. */
    SECOND: Timescale;
    /** 1,000 units per second. */
    MILLI: Timescale;
    /** 1,000,000 units per second. */
    MICRO: Timescale;
    /** 1,000,000,000 units per second. */
    NANO: Timescale;
};
/**
 * A presentation timestamp: a raw value in a given {@link Timescale}.
 *
 * Mirrors the Rust `Timestamp`. Unlike the bare `Milli`/`Micro` aliases it carries its
 * own scale, so a track can pick its units and conversions can't silently mix them up.
 *
 * The value must be finite and in `[0, Number.MAX_SAFE_INTEGER]`. Fractions are allowed
 * (`performance.now()`, scale conversion). Encoding rounds to the nearest integer at the
 * track timescale. Integer timestamps are exact through `2^53 - 1` units; this package
 * does not use BigInt for timestamps. {@link Timestamp.as} also refuses a converted
 * value that leaves that range, so a legal source timestamp cannot become an unencodable
 * wire timestamp after a scale change.
 */
export declare class Timestamp {
    /** The raw value, in `scale` units. */
    readonly value: number;
    /** Units per second the {@link value} is measured in. */
    readonly scale: Timescale;
    /** Build a timestamp of `value` units at `scale`. */
    constructor(value: number, scale: Timescale);
    /** Monotonic now (`performance.now()`, milliseconds since page load), not wall-clock time. */
    static now(): Timestamp;
    /** A timestamp of `ms` milliseconds. */
    static fromMillis(ms: number): Timestamp;
    /** A timestamp of `us` microseconds. */
    static fromMicros(us: number): Timestamp;
    /** This timestamp's value re-expressed at `scale`; throws if the result is not in the safe range. */
    as(scale: Timescale): number;
    /** The value in milliseconds. */
    asMillis(): number;
    /** The value in microseconds. */
    asMicros(): number;
}
/** A duration in seconds, branded so it can't be mixed with other units. */
export type Second = number & {
    readonly _brand: "second";
};
/** Constructors, conversions, and arithmetic for {@link Second} values. */
export declare const Second: ((value: number) => Second) & {
    zero: Second;
    fromNano: (ns: Nano) => Second;
    fromMicro: (us: Micro) => Second;
    fromMilli: (ms: Milli) => Second;
    toNano: (s: Second) => Nano;
    toMicro: (s: Second) => Micro;
    toMilli: (s: Second) => Milli;
    now: () => Second;
    add: (a: Second, b: Second) => Second;
    sub: (a: Second, b: Second) => Second;
    mul: (a: Second, b: number) => Second;
    div: (a: Second, b: number) => Second;
    max: (a: Second, b: Second) => Second;
    min: (a: Second, b: Second) => Second;
};
//# sourceMappingURL=time.d.ts.map