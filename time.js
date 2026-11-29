/**
 * Branded time types (nanoseconds, microseconds, milliseconds, seconds) with conversions,
 * plus {@link Timescale} and {@link Timestamp} for presentation timing.
 *
 * @module
 */
/** Constructors, conversions, and arithmetic for {@link Nano} values. */
// Calling `Nano(x)` brands a raw number as nanoseconds. The unit is the caller's assertion: no
// conversion happens, so reach for `fromMicro`/`fromMilli`/`fromSecond` when the source has a unit.
export const Nano = Object.assign((value) => value, {
    zero: 0,
    fromMicro: (us) => (us * 1_000),
    fromMilli: (ms) => (ms * 1_000_000),
    fromSecond: (s) => (s * 1_000_000_000),
    toMicro: (ns) => (ns / 1_000),
    toMilli: (ns) => (ns / 1_000_000),
    toSecond: (ns) => (ns / 1_000_000_000),
    now: () => (performance.now() * 1_000_000),
    add: (a, b) => (a + b),
    sub: (a, b) => (a - b),
    mul: (a, b) => (a * b),
    div: (a, b) => (a / b),
    max: (a, b) => Math.max(a, b),
    min: (a, b) => Math.min(a, b),
});
/** Constructors, conversions, and arithmetic for {@link Micro} values. */
// Calling `Micro(x)` brands a raw number as microseconds. See the `Nano` note: this asserts the unit
// rather than converting, so use `fromNano`/`fromMilli`/`fromSecond` to convert from another unit.
export const Micro = Object.assign((value) => value, {
    zero: 0,
    fromNano: (ns) => (ns / 1_000),
    fromMilli: (ms) => (ms * 1_000),
    fromSecond: (s) => (s * 1_000_000),
    toNano: (us) => (us * 1_000),
    toMilli: (us) => (us / 1_000),
    toSecond: (us) => (us / 1_000_000),
    now: () => (performance.now() * 1_000),
    add: (a, b) => (a + b),
    sub: (a, b) => (a - b),
    mul: (a, b) => (a * b),
    div: (a, b) => (a / b),
    max: (a, b) => Math.max(a, b),
    min: (a, b) => Math.min(a, b),
});
/** Constructors, conversions, and arithmetic for {@link Milli} values. */
// Calling `Milli(x)` brands a raw number as milliseconds. See the `Nano` note: this asserts the unit
// rather than converting, so use `fromNano`/`fromMicro`/`fromSecond` to convert from another unit.
export const Milli = Object.assign((value) => value, {
    zero: 0,
    fromNano: (ns) => (ns / 1_000_000),
    fromMicro: (us) => (us / 1_000),
    fromSecond: (s) => (s * 1_000),
    toNano: (ms) => (ms * 1_000_000),
    toMicro: (ms) => (ms * 1_000),
    toSecond: (ms) => (ms / 1_000),
    now: () => performance.now(),
    add: (a, b) => (a + b),
    sub: (a, b) => (a - b),
    mul: (a, b) => (a * b),
    div: (a, b) => (a / b),
    max: (a, b) => Math.max(a, b),
    min: (a, b) => Math.min(a, b),
});
/**
 * Named timescales and a checked constructor.
 *
 * Units per second must be a safe integer ≥ 1. JavaScript numbers are exact only
 * through `Number.MAX_SAFE_INTEGER` (`2^53 - 1`); the wire varint range goes
 * to `2^62 - 1`, which Rust accepts and this constructor refuses.
 */
export const Timescale = Object.assign((unitsPerSecond) => {
    if (!Number.isSafeInteger(unitsPerSecond) || unitsPerSecond <= 0) {
        throw new RangeError(`invalid timescale: ${unitsPerSecond}`);
    }
    return unitsPerSecond;
}, {
    /** One unit per second. */
    SECOND: 1,
    /** 1,000 units per second. */
    MILLI: 1_000,
    /** 1,000,000 units per second. */
    MICRO: 1_000_000,
    /** 1,000,000,000 units per second. */
    NANO: 1_000_000_000,
});
function assertTimestampValue(value) {
    if (!Number.isFinite(value) || value < 0 || value > Number.MAX_SAFE_INTEGER) {
        throw new RangeError(`invalid timestamp: ${value}`);
    }
}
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
export class Timestamp {
    /** The raw value, in `scale` units. */
    value;
    /** Units per second the {@link value} is measured in. */
    scale;
    /** Build a timestamp of `value` units at `scale`. */
    constructor(value, scale) {
        assertTimestampValue(value);
        this.value = value;
        this.scale = Timescale(scale);
    }
    /** Monotonic now (`performance.now()`, milliseconds since page load), not wall-clock time. */
    static now() {
        return new Timestamp(performance.now(), Timescale.MILLI);
    }
    /** A timestamp of `ms` milliseconds. */
    static fromMillis(ms) {
        return new Timestamp(ms, Timescale.MILLI);
    }
    /** A timestamp of `us` microseconds. */
    static fromMicros(us) {
        return new Timestamp(us, Timescale.MICRO);
    }
    /** This timestamp's value re-expressed at `scale`; throws if the result is not in the safe range. */
    as(scale) {
        const dest = Timescale(scale);
        const converted = dest === this.scale ? this.value : (this.value * dest) / this.scale;
        assertTimestampValue(converted);
        return converted;
    }
    /** The value in milliseconds. */
    asMillis() {
        return this.as(Timescale.MILLI);
    }
    /** The value in microseconds. */
    asMicros() {
        return this.as(Timescale.MICRO);
    }
}
/** Constructors, conversions, and arithmetic for {@link Second} values. */
// Calling `Second(x)` brands a raw number as seconds. See the `Nano` note: this asserts the unit
// rather than converting, so use `fromNano`/`fromMicro`/`fromMilli` to convert from another unit.
export const Second = Object.assign((value) => value, {
    zero: 0,
    fromNano: (ns) => (ns / 1_000_000_000),
    fromMicro: (us) => (us / 1_000_000),
    fromMilli: (ms) => (ms / 1_000),
    toNano: (s) => (s * 1_000_000_000),
    toMicro: (s) => (s * 1_000_000),
    toMilli: (s) => (s * 1_000),
    now: () => (performance.now() / 1_000),
    add: (a, b) => (a + b),
    sub: (a, b) => (a - b),
    mul: (a, b) => (a * b),
    div: (a, b) => (a / b),
    max: (a, b) => Math.max(a, b),
    min: (a, b) => Math.min(a, b),
});
//# sourceMappingURL=time.js.map