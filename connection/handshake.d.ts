import * as Ietf from "../ietf/index.ts";
import { Reader, Stream } from "../stream.ts";
/**
 * Draft-17+ SETUP exchange. Each side opens a uni stream, writes its Setup
 * message, and reads the peer's Setup off an incoming uni stream. The two
 * halves run in parallel and the protocol is symmetric, so both `connect`
 * (client) and `accept` (server) use this same function.
 *
 * Returns the control stream, the uni streams that arrived before it (see
 * {@link receiveSetup}), plus what the peer's SETUP declared: whether it requires
 * solicitation, which decides whether we announce namespaces unprompted (see the MoQ Solicit
 * extension), and its Hop ID (see the MoQ Cluster extension). We declare both ourselves on
 * every session: we send SUBSCRIBE_NAMESPACE for each prefix we want, so an unsolicited
 * advertisement can tell us nothing we won't have asked for, and a peer that knows our Hop
 * ID can withhold the advertisements that already flowed through us.
 */
export declare function exchangeSetup(transport: WebTransport, version: Ietf.IetfVersion, implementation: string): Promise<{
    control: Stream;
    early: Reader[];
    solicit: boolean | undefined;
    hidden: boolean;
    cluster: Ietf.Cluster.Hops;
}>;
//# sourceMappingURL=handshake.d.ts.map