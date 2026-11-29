export declare class TimeoutError extends Error {
    constructor(message: string);
}
export declare function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T>;
//# sourceMappingURL=timeout.d.ts.map