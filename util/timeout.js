export class TimeoutError extends Error {
    constructor(message) {
        super(message);
        this.name = "TimeoutError";
    }
}
// Race `promise` against a timeout. There's no cancellation; if `promise`
// settles after the timeout fires the caller is responsible for cleaning up
// any side effects (open streams, etc.) it may produce.
export function withTimeout(promise, ms, message) {
    let timer;
    const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new TimeoutError(message)), ms);
    });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}
//# sourceMappingURL=timeout.js.map