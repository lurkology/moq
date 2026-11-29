/**
 * Connection statistics: what the local transport counts, and what the peer reports.
 *
 * @module
 */
import * as Time from "../time.js";
/**
 * Snapshot `quic` via `getStats()`, or an empty snapshot when the transport doesn't
 * implement it (the qmux/WebSocket fallback, older browsers) or the call fails.
 *
 * @internal
 */
export async function transportStats(quic) {
    const getStats = quic.getStats;
    if (typeof getStats !== "function")
        return {};
    try {
        const stats = await getStats.call(quic);
        return {
            rtt: stats.smoothedRtt !== undefined ? Time.Milli(stats.smoothedRtt) : undefined,
            estimatedSendRate: stats.estimatedSendRate ?? undefined,
            bytesSent: stats.bytesSent,
            bytesReceived: stats.bytesReceived,
            bytesLost: stats.bytesLost,
            packetsSent: stats.packetsSent,
            packetsReceived: stats.packetsReceived,
            packetsLost: stats.packetsLost,
        };
    }
    catch {
        return {};
    }
}
//# sourceMappingURL=stats.js.map