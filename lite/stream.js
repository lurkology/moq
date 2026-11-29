export const StreamId = {
    Session: 0,
    Announce: 1,
    Subscribe: 2,
    Fetch: 3,
    Probe: 4,
    Goaway: 5,
    Track: 6,
    ClientCompat: 0x20,
    ServerCompat: 0x21,
};
/**
 * The varint type prefix on a unidirectional data stream.
 *
 * `Group` is the per-group frame stream. `Setup` (lite-05+) carries the single SETUP
 * message advertising this endpoint's capabilities.
 */
export const DataType = {
    Group: 0,
    Setup: 1,
};
//# sourceMappingURL=stream.js.map