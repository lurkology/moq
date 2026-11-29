import { Milli } from "./time.ts";
/**
 * How long a subscriber waits for a group stream it cannot account for once the publisher
 * has ended the subscription.
 *
 * A group reset before its header arrived leaves no trace, and QUIC does not order streams,
 * so a stream opened before the end can still be in flight after it. This bounds the wait on
 * IETF, and on moq-lite when the subscription has no max age to bound it with.
 */
export declare const TAIL_GRACE_MS: Milli;
/** How a {@link Tail} measures its grace. */
export interface TailOptions {
    /** How long to wait for a group that cannot be accounted for. Read each time it is needed. */
    grace?: () => Milli;
    /** The clock, in `performance.now()` milliseconds. */
    now?: () => number;
}
//# sourceMappingURL=tail.d.ts.map