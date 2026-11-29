import * as Ietf from "../ietf/index.js";
import * as Lite from "../lite/index.js";
import { Stream } from "../stream.js";
import { forwardAnnounced } from "./forward.js";
import { exchangeSetup } from "./handshake.js";
/**
 * Server-side handshake: accepts a transport and performs the server half of the SETUP exchange.
 *
 * @param transport - The WebTransport session to accept
 * @param url - The URL of the connection
 * @param props - Optional configuration
 * @returns A promise that resolves to a Connection instance
 */
export async function accept({ transport, url, ...props }) {
    const connection = await acceptInner(transport, url, props);
    if (props.consume)
        forwardAnnounced(connection, props.consume);
    return connection;
}
async function acceptInner(transport, url, props) {
    // The DOM lib has no `protocol` property yet. It is "" when none was negotiated, and
    // undefined in a browser that predates subprotocols (Firefox before 155).
    const protocol = transport.protocol;
    const wiring = {
        discovery: props.discovery ?? true,
        publish: props.publish,
    };
    if (protocol === Ietf.ALPN.DRAFT_22) {
        return acceptAlpn(transport, url, Ietf.Version.DRAFT_22, wiring);
    }
    if (protocol === Ietf.ALPN.DRAFT_21) {
        return acceptAlpn(transport, url, Ietf.Version.DRAFT_21, wiring);
    }
    if (protocol === Ietf.ALPN.DRAFT_20) {
        return acceptAlpn(transport, url, Ietf.Version.DRAFT_20, wiring);
    }
    if (protocol === Ietf.ALPN.DRAFT_19) {
        return acceptAlpn(transport, url, Ietf.Version.DRAFT_19, wiring);
    }
    else if (protocol === Ietf.ALPN.DRAFT_18) {
        return acceptAlpn(transport, url, Ietf.Version.DRAFT_18, wiring);
    }
    else if (protocol === Ietf.ALPN.DRAFT_17) {
        return acceptAlpn(transport, url, Ietf.Version.DRAFT_17, wiring);
    }
    else if (protocol === Ietf.ALPN.DRAFT_16) {
        return acceptSetup(transport, url, Ietf.Version.DRAFT_16, wiring);
    }
    else if (protocol === Ietf.ALPN.DRAFT_15) {
        return acceptSetup(transport, url, Ietf.Version.DRAFT_15, wiring);
    }
    else if (protocol === Lite.ALPN_07_WIP) {
        return new Lite.Connection({ url, quic: transport, version: Lite.Version.DRAFT_07, ...wiring });
    }
    else if (protocol === Lite.ALPN_06) {
        return new Lite.Connection({ url, quic: transport, version: Lite.Version.DRAFT_06, ...wiring });
    }
    else if (protocol === Lite.ALPN_05) {
        return new Lite.Connection({ url, quic: transport, version: Lite.Version.DRAFT_05, ...wiring });
    }
    else if (protocol === Lite.ALPN_04) {
        return new Lite.Connection({ url, quic: transport, version: Lite.Version.DRAFT_04, ...wiring });
    }
    else if (protocol === Lite.ALPN_03) {
        return new Lite.Connection({ url, quic: transport, version: Lite.Version.DRAFT_03, ...wiring });
    }
    else if (protocol === Lite.ALPN || protocol === "" || protocol === undefined) {
        return acceptNegotiated(transport, url, wiring, props.version);
    }
    else {
        throw new Error(`unsupported WebTransport protocol: ${protocol}`);
    }
}
/**
 * Draft-17+ accept: ALPN already pinned the version. SETUP is exchanged over
 * a pair of uni streams using stream type 0x2F00.
 */
async function acceptAlpn(transport, url, version, wiring) {
    const { control, early, solicit, hidden, cluster } = await exchangeSetup(transport, version, "moq-lite-js");
    return new Ietf.Connection({
        ...wiring,
        client: false,
        url,
        quic: transport,
        control,
        early,
        solicit,
        hidden,
        cluster,
        // v17+ uses NativeSession which manages its own request IDs; maxRequestId is unused.
        maxRequestId: 0n,
        version,
    });
}
/**
 * Legacy accept (draft-15/16): ALPN pinned the version, but the SETUP message
 * is still exchanged over a bidi stream wrapped in the moq-lite compat envelope.
 */
async function acceptSetup(transport, url, version, wiring) {
    // Accept bidi, read ClientSetup, write ServerSetup
    const stream = await Stream.accept(transport, version);
    if (!stream)
        throw new Error("no incoming bidi stream for SETUP");
    const clientCompat = await stream.reader.u53();
    if (clientCompat !== Lite.StreamId.ClientCompat) {
        throw new Error(`unexpected client message type: 0x${clientCompat.toString(16)}`);
    }
    const client = await Ietf.ClientSetup.decode(stream.reader, version);
    await stream.writer.u53(Lite.StreamId.ServerCompat);
    const encoder = new TextEncoder();
    const params = new Ietf.SetupOptions();
    params.setVarint(Ietf.SetupOption.MaxRequestId, 42069n);
    params.setBytes(Ietf.SetupOption.Implementation, encoder.encode("moq-lite-js"));
    Ietf.solicitIntoSetup(params);
    Ietf.hiddenIntoSetup(params);
    const server = new Ietf.ServerSetup({ version, parameters: params });
    await server.encode(stream.writer, version);
    const maxRequestId = 42069n;
    return new Ietf.Connection({
        ...wiring,
        client: false,
        url,
        quic: transport,
        control: stream,
        maxRequestId,
        version,
        solicit: Ietf.solicitFromSetup(client.parameters),
        hidden: Ietf.hiddenFromSetup(client.parameters),
    });
}
async function acceptNegotiated(transport, url, wiring, version) {
    const setupVersion = Ietf.Version.DRAFT_14;
    const stream = await Stream.accept(transport, setupVersion);
    if (!stream)
        throw new Error("no incoming bidi stream for SETUP");
    const clientCompat = await stream.reader.u53();
    if (clientCompat !== Lite.StreamId.ClientCompat) {
        throw new Error(`unexpected client message type: 0x${clientCompat.toString(16)}`);
    }
    const client = await Ietf.ClientSetup.decode(stream.reader, setupVersion);
    // Pick the requested version, or first matching version from client's list
    const allVersions = [...Object.values(Lite.Version), ...Object.values(Ietf.Version)];
    let selectedVersion;
    if (version !== undefined) {
        selectedVersion = version;
    }
    else {
        const match = client.versions.find((v) => allVersions.includes(v));
        if (match === undefined) {
            throw new Error(`no common version found; client offered: ${client.versions.map((v) => v.toString(16)).join(", ")}`);
        }
        selectedVersion = match;
    }
    await stream.writer.u53(Lite.StreamId.ServerCompat);
    const encoder = new TextEncoder();
    const params = new Ietf.SetupOptions();
    params.setVarint(Ietf.SetupOption.MaxRequestId, 42069n);
    params.setBytes(Ietf.SetupOption.Implementation, encoder.encode("moq-lite-js"));
    Ietf.solicitIntoSetup(params);
    Ietf.hiddenIntoSetup(params);
    const server = new Ietf.ServerSetup({ version: selectedVersion, parameters: params });
    await server.encode(stream.writer, setupVersion);
    if (Object.values(Lite.Version).includes(selectedVersion)) {
        return new Lite.Connection({
            url,
            quic: transport,
            version: selectedVersion,
            session: stream,
            ...wiring,
        });
    }
    else if (Object.values(Ietf.Version).includes(selectedVersion)) {
        const maxRequestId = client.parameters.getVarint(Ietf.SetupOption.MaxRequestId) ?? 0n;
        return new Ietf.Connection({
            ...wiring,
            client: false,
            url,
            quic: transport,
            control: stream,
            maxRequestId,
            version: selectedVersion,
            solicit: Ietf.solicitFromSetup(client.parameters),
            hidden: Ietf.hiddenFromSetup(client.parameters),
        });
    }
    else {
        throw new Error(`unsupported version: ${selectedVersion.toString(16)}`);
    }
}
//# sourceMappingURL=accept.js.map