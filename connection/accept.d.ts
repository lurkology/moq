import type { Consumer as OriginConsumer, Producer as OriginProducer } from "../origin.ts";
import type { Established } from "./established.ts";
/** Options for {@link accept}. */
export interface AcceptProps {
    /** The accepted transport. */
    transport: WebTransport;
    /** The request URL associated with the transport. */
    url: URL;
    /** Version to select during SETUP negotiation (for non-ALPN paths). */
    version?: number;
    /**
     * Whether this server supports broadcast discovery; see {@link Established.discovery}.
     * Defaults to true.
     */
    discovery?: boolean;
    /**
     * The origin whose broadcasts the session announces and serves to the peer. Omit to
     * publish nothing. Borrowed, not owned: closing the session leaves its broadcasts alone.
     */
    publish?: OriginConsumer;
    /**
     * The origin the session feeds with the peer's announced broadcasts. Omit to discover
     * nothing. The entries retract when the session dies; see the `consume` connect option.
     */
    consume?: OriginProducer;
}
/**
 * Server-side handshake: accepts a transport and performs the server half of the SETUP exchange.
 *
 * @param transport - The WebTransport session to accept
 * @param url - The URL of the connection
 * @param props - Optional configuration
 * @returns A promise that resolves to a Connection instance
 */
export declare function accept({ transport, url, ...props }: AcceptProps): Promise<Established>;
//# sourceMappingURL=accept.d.ts.map