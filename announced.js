/**
 * Broadcast announcement streams: which broadcast paths are available under a scope.
 *
 * @module
 */
import { Once, Signal } from "@moq/signals";
/** Whether a route covers the path after an update of this {@link Kind}. */
export function isActive(kind) {
    return kind !== "retracted";
}
/** Reactive backing state shared by announcement producers and consumers. */
class AnnounceState {
    queue = new Signal([]);
    closed = new Once();
}
// Once.set throws on a second settle, and both ends of a stream can close independently.
function closeState(state, abort) {
    if (state.closed.peek() !== undefined)
        return;
    state.closed.set(abort ?? null);
    state.queue.mutate((queue) => {
        queue.length = 0;
    });
}
/**
 * The write side of an announcement stream.
 *
 * @public
 */
export class Producer {
    #state = new AnnounceState();
    /**
     * Settles once the stream closes: `null` on a clean close, or the abort {@link Error}.
     * Peek it synchronously (`undefined` while open), observe it reactively, or `await` it.
     */
    get closed() {
        return this.#state.closed;
    }
    /** A read handle for this announcement stream. */
    consume() {
        return makeConsumer(this.#state);
    }
    /** Writes an announcement to the queue. */
    append(update) {
        if (this.#state.closed.peek() !== undefined)
            throw new Error("announcements are closed");
        this.#state.queue.mutate((queue) => {
            queue.push(update);
        });
    }
    /** Closes the writer. Idempotent. */
    close(abort) {
        closeState(this.#state, abort);
    }
}
// Constructs a Consumer from within this module without exposing a public constructor
// that would leak the unexported AnnounceState. Assigned in the class's static block.
let makeConsumer;
/**
 * The read side of an announcement stream.
 *
 * Created internally: obtain one from {@link Producer.consume} or the connection's
 * `announced(scope)`.
 *
 * @public
 */
export class Consumer {
    #state;
    constructor(state) {
        this.#state = state;
    }
    /** Settles once the stream closes; see {@link Producer.closed}. */
    get closed() {
        return this.#state.closed;
    }
    static {
        makeConsumer = (state) => new Consumer(state);
    }
    /** The announcements as they arrive, until the stream closes. */
    async *[Symbol.asyncIterator]() {
        for (;;) {
            const update = await this.next();
            if (!update)
                return;
            yield update;
        }
    }
    /** Returns the next announcement. */
    async next() {
        for (;;) {
            const announce = this.#state.queue.peek().shift();
            if (announce)
                return announce;
            const closed = this.#state.closed.peek();
            if (closed instanceof Error)
                throw closed;
            if (closed !== undefined)
                return undefined;
            await Signal.race(this.#state.queue, this.#state.closed);
        }
    }
    /** Closes the reader. Idempotent. */
    close(abort) {
        closeState(this.#state, abort);
    }
}
//# sourceMappingURL=announced.js.map