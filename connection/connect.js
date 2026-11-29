import Session from "@moq/qmux";
import { error, fromClose } from "../error.js";
import * as Ietf from "../ietf/index.js";
import * as Lite from "../lite/index.js";
import { Stream } from "../stream.js";
import * as Time from "../time.js";
import * as Hex from "../util/hex.js";
import { dev, redact } from "../util/log.js";
import { isWebTransportSupported } from "./browser.js";
import { forwardAnnounced } from "./forward.js";
import { exchangeSetup } from "./handshake.js";
// Default head start for WebTransport before attempting the WebSocket fallback.
const DEFAULT_WEBSOCKET_DELAY_MS = Time.Milli(500);
// RESET_STREAM and CONNECTION_CLOSE are separate transport notifications. Give the latter
// time to surface its authoritative code without letting a reset-only peer stall SETUP forever.
const SETUP_CLOSE_GRACE_MS = 100;
// Save if WebSocket won the last race, so we won't give QUIC a head start next time.
const websocketWon = new Set();
/** The default connect signal: never aborts. */
const NEVER_ABORTED = new AbortController().signal;
/**
 * Establishes a connection to a MOQ server.
 *
 * @param url - The URL of the server to connect to
 * @param props - Connection options
 * @returns A promise that resolves to an established session
 */
export async function connect({ url, ...props }) {
    const signal = props.signal ?? NEVER_ABORTED;
    signal.throwIfAborted();
    // Resolves on abort so every in-flight transport tears itself down.
    const { promise: abort, resolve } = Promise.withResolvers();
    const onAbort = () => resolve();
    signal.addEventListener("abort", onAbort, { once: true });
    const pending = connectInner(url, props, abort);
    try {
        // A `pending` rejection propagates unless the abort beat it to the finish line.
        const connection = await Promise.race([pending, abort.then(() => undefined)]);
        if (connection && !signal.aborted) {
            if (props.consume)
                forwardAnnounced(connection, props.consume);
            return connection;
        }
        // Close a connection that settles after the abort.
        pending.then((conn) => conn.close()).catch(() => { });
        throw signal.reason;
    }
    finally {
        signal.removeEventListener("abort", onAbort);
    }
}
async function connectInner(url, props, abort) {
    const wiring = {
        discovery: props.discovery ?? true,
        publish: props.publish,
    };
    if (props.transport) {
        const transport = props.transport;
        void abort.then(() => transport.close());
        return connectTransport(url, transport, wiring);
    }
    // Stop transports after one connects or the caller aborts.
    const { promise: raced, resolve: done } = Promise.withResolvers();
    const cancel = Promise.race([raced, abort]);
    const webtransport = isWebTransportSupported() ? connectWebTransport(url, cancel, props.webtransport) : undefined;
    // Give QUIC a head start to connect before trying WebSocket, unless WebSocket has won in the past.
    // NOTE that QUIC should be faster because it involves 1/2 fewer RTTs.
    const headstart = !webtransport || websocketWon.has(url.toString()) ? 0 : (props.websocket?.delay ?? DEFAULT_WEBSOCKET_DELAY_MS);
    const websocket = props.websocket?.enabled !== false
        ? connectWebSocket(props.websocket?.url ?? url, headstart, cancel)
        : undefined;
    if (!websocket && !webtransport) {
        throw new Error("no transport available; WebTransport not supported and WebSocket is disabled");
    }
    // Race the available transports, using `.any` to ignore if one participant has an error.
    // `webtransport`/`websocket` are `Promise | undefined`, so test existence explicitly: a
    // promise is always truthy, so bare truthiness here would be a misused-promise.
    const session = await Promise.any(webtransport !== undefined
        ? websocket !== undefined
            ? [websocket, webtransport]
            : [webtransport]
        : [websocket]);
    done();
    if (!session)
        throw new Error("no transport available");
    // Abort the setup handshake without leaking the selected transport.
    void abort.then(() => session.close());
    // Save if WebSocket won the last race, so we won't give QUIC a head start next time.
    if (session instanceof Session) {
        // Still a warning, not a debug line: losing the race means we fell back off QUIC.
        if (dev())
            console.warn(redact(url), "connected via WebSocket");
        websocketWon.add(url.toString());
    }
    else if (dev()) {
        console.debug(redact(url), "connected via WebTransport");
    }
    // The remaining setup is identical whether the transport was raced or supplied.
    return await connectTransport(url, session, wiring);
}
async function connectTransport(url, session, wiring) {
    const closed = session.closed.then(fromClose, error);
    const terminal = closed.then((cause) => {
        throw cause ?? new Error("session closed during SETUP");
    });
    try {
        return await Promise.race([terminal, negotiate(url, session, wiring)]);
    }
    catch (cause) {
        // A session shutdown can reject its SETUP stream before `closed` publishes the
        // peer's close code. Wait briefly without closing locally, since a local clean close
        // could overwrite that code. A reset-only peer is cleaned up after the grace period.
        const pending = Symbol("session close pending");
        const final = await Promise.race([
            closed,
            new Promise((resolve) => setTimeout(() => resolve(pending), SETUP_CLOSE_GRACE_MS)),
        ]);
        if (final !== pending) {
            if (final)
                throw final;
            throw cause;
        }
        session.close();
        throw cause;
    }
}
// Negotiate the MoQ protocol over an established transport. The caller races this against
// the session closing so a close code is not lost behind a failed or stalled SETUP stream.
async function negotiate(url, session, wiring) {
    // The DOM lib has no `protocol` property yet. It is "" when none was negotiated, and
    // undefined in a browser that predates subprotocols (Firefox before 155).
    const protocol = session.protocol || undefined;
    if (dev())
        console.debug(redact(url), "negotiated ALPN:", protocol ?? "(none)");
    // Choose setup encoding based on negotiated WebTransport protocol (if any).
    let setupVersion;
    const modernVersion = protocol === Ietf.ALPN.DRAFT_22
        ? Ietf.Version.DRAFT_22
        : protocol === Ietf.ALPN.DRAFT_21
            ? Ietf.Version.DRAFT_21
            : protocol === Ietf.ALPN.DRAFT_20
                ? Ietf.Version.DRAFT_20
                : protocol === Ietf.ALPN.DRAFT_19
                    ? Ietf.Version.DRAFT_19
                    : protocol === Ietf.ALPN.DRAFT_18
                        ? Ietf.Version.DRAFT_18
                        : protocol === Ietf.ALPN.DRAFT_17
                            ? Ietf.Version.DRAFT_17
                            : undefined;
    if (modernVersion !== undefined) {
        return await handshakeAlpn(url, session, modernVersion, wiring);
    }
    else if (protocol === Ietf.ALPN.DRAFT_16) {
        setupVersion = Ietf.Version.DRAFT_16;
    }
    else if (protocol === Ietf.ALPN.DRAFT_15) {
        setupVersion = Ietf.Version.DRAFT_15;
    }
    else if (protocol === Lite.ALPN_07_WIP) {
        return new Lite.Connection({ url, quic: session, version: Lite.Version.DRAFT_07, ...wiring });
    }
    else if (protocol === Lite.ALPN_06) {
        return new Lite.Connection({ url, quic: session, version: Lite.Version.DRAFT_06, ...wiring });
    }
    else if (protocol === Lite.ALPN_05) {
        return new Lite.Connection({ url, quic: session, version: Lite.Version.DRAFT_05, ...wiring });
    }
    else if (protocol === Lite.ALPN_04) {
        return new Lite.Connection({ url, quic: session, version: Lite.Version.DRAFT_04, ...wiring });
    }
    else if (protocol === Lite.ALPN_03) {
        return new Lite.Connection({ url, quic: session, version: Lite.Version.DRAFT_03, ...wiring });
    }
    else if (protocol === Lite.ALPN || protocol === "" || protocol === undefined) {
        setupVersion = Ietf.Version.DRAFT_14;
    }
    else {
        throw new Error(`unsupported WebTransport protocol: ${protocol}`);
    }
    const stream = await Stream.open(session, { version: setupVersion });
    await stream.writer.u53(Lite.StreamId.ClientCompat);
    const encoder = new TextEncoder();
    const params = new Ietf.SetupOptions();
    params.setVarint(Ietf.SetupOption.MaxRequestId, 42069n);
    params.setBytes(Ietf.SetupOption.Implementation, encoder.encode("moq-lite-js"));
    Ietf.solicitIntoSetup(params);
    Ietf.hiddenIntoSetup(params);
    const client = new Ietf.ClientSetup({
        versions: setupVersion === Ietf.Version.DRAFT_16
            ? [Ietf.Version.DRAFT_16]
            : setupVersion === Ietf.Version.DRAFT_15
                ? [Ietf.Version.DRAFT_15]
                : [Lite.Version.DRAFT_02, Lite.Version.DRAFT_01, Ietf.Version.DRAFT_14],
        parameters: params,
    });
    await client.encode(stream.writer, setupVersion);
    const serverCompat = await stream.reader.u53();
    if (serverCompat !== Lite.StreamId.ServerCompat) {
        throw new Error(`unsupported server message type: ${serverCompat.toString()}`);
    }
    const server = await Ietf.ServerSetup.decode(stream.reader, setupVersion);
    if (Object.values(Lite.Version).includes(server.version)) {
        return new Lite.Connection({
            url,
            quic: session,
            version: server.version,
            session: stream,
            ...wiring,
        });
    }
    else if (Object.values(Ietf.Version).includes(server.version)) {
        const maxRequestId = server.parameters.getVarint(Ietf.SetupOption.MaxRequestId) ?? 0n;
        return new Ietf.Connection({
            ...wiring,
            client: true,
            url,
            quic: session,
            control: stream,
            maxRequestId,
            version: server.version,
            solicit: Ietf.solicitFromSetup(server.parameters),
            hidden: Ietf.hiddenFromSetup(server.parameters),
        });
    }
    else {
        throw new Error(`unsupported server version: ${server.version.toString()}`);
    }
}
/**
 * Draft-17+ client handshake. ALPN already pinned the version; SETUP is
 * exchanged over a pair of uni streams using stream type 0x2F00.
 */
async function handshakeAlpn(url, session, version, wiring) {
    const { control, early, solicit, hidden, cluster } = await exchangeSetup(session, version, "moq-lite-js");
    return new Ietf.Connection({
        ...wiring,
        client: true,
        url,
        quic: session,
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
// Strip PEM armor and base64-decode to the raw DER bytes.
function pemToDer(pem) {
    // indexOf rather than a lazy regex, which goes quadratic on repeated BEGIN lines without an END.
    const begin = "-----BEGIN CERTIFICATE-----";
    const start = pem.indexOf(begin);
    const end = start < 0 ? -1 : pem.indexOf("-----END CERTIFICATE-----", start + begin.length);
    const body = end < 0 ? "" : pem.slice(start + begin.length, end).replace(/\s+/g, "");
    if (!body) {
        throw new Error("invalid PEM certificate: missing -----BEGIN/END CERTIFICATE----- armor");
    }
    const binary = atob(body);
    const der = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        der[i] = binary.charCodeAt(i);
    }
    return der;
}
/**
 * Compute the SHA-256 hash of a certificate, the value `serverCertificateHashes`
 * pins. Accepts a PEM string or raw DER bytes. Matches the hex fingerprints a moq
 * server reports, so `Hex.fromBytes(await certificateHash(pem))` round-trips.
 */
export async function certificateHash(cert) {
    const der = typeof cert === "string" ? pemToDer(cert) : cert;
    const digest = await crypto.subtle.digest("SHA-256", der);
    return new Uint8Array(digest);
}
// Normalize our friendlier pinning options into the DOM `serverCertificateHashes`.
async function resolveCertificateHashes(options) {
    const hashes = [];
    for (const hash of options?.serverCertificateHashes ?? []) {
        const value = typeof hash.value === "string" ? Hex.toBytes(hash.value) : hash.value;
        hashes.push({ algorithm: hash.algorithm ?? "sha-256", value });
    }
    if (options?.serverCertificate !== undefined) {
        hashes.push({ algorithm: "sha-256", value: await certificateHash(options.serverCertificate) });
    }
    return hashes.length > 0 ? hashes : undefined;
}
async function connectWebTransport(url, cancel, options) {
    let finalUrl = url;
    // Our custom pinning fields are normalized separately; the rest are DOM options.
    const { serverCertificate: _cert, serverCertificateHashes: _hashes, ...webtransport } = options ?? {};
    const finalOptions = {
        allowPooling: false,
        congestionControl: "low-latency",
        protocols: [
            // Lite.ALPN_07_WIP is intentionally omitted: lite-07 is work-in-progress and
            // not advertised by default (negotiate still accepts it if a server selects it).
            Lite.ALPN_06,
            Lite.ALPN_05,
            Lite.ALPN_04,
            Lite.ALPN_03,
            Lite.ALPN,
            Ietf.ALPN.DRAFT_22,
            Ietf.ALPN.DRAFT_21,
            Ietf.ALPN.DRAFT_20,
            Ietf.ALPN.DRAFT_19,
            Ietf.ALPN.DRAFT_18,
            Ietf.ALPN.DRAFT_17,
            Ietf.ALPN.DRAFT_16,
            Ietf.ALPN.DRAFT_15,
        ],
        ...webtransport,
    };
    // Accumulate caller-provided pins first, then append anything we fetch below,
    // so a fetched fingerprint never clobbers hashes passed in via options.
    const hashes = (await resolveCertificateHashes(options)) ?? [];
    // Only perform certificate fetch and URL rewrite when polyfill is not needed
    // This is needed because WebTransport is a butt to work with in local development.
    if (url.protocol === "http:") {
        const fingerprintUrl = new URL(url);
        fingerprintUrl.pathname = "/certificate.sha256";
        // The certificate endpoint is unauthenticated, so don't hand it the token.
        fingerprintUrl.search = "";
        // Dev-only path: http:// can't be a real WebTransport origin, so we fetch the
        // self-signed cert's hash over plain HTTP and pin it. Production uses https://
        // and never reaches here. Keep this at debug so it doesn't read as a problem.
        if (dev()) {
            console.debug(redact(fingerprintUrl), "performing an insecure fingerprint fetch; use https:// in production");
        }
        // Fetch the fingerprint from the server.
        // TODO cancel the request if the effect is cancelled.
        const fingerprint = await Promise.race([fetch(fingerprintUrl), cancel]);
        if (!fingerprint)
            return undefined;
        const fingerprintText = await Promise.race([fingerprint.text(), cancel]);
        if (fingerprintText === undefined)
            return undefined;
        hashes.push({ algorithm: "sha-256", value: Hex.toBytes(fingerprintText) });
        finalUrl = new URL(url);
        finalUrl.protocol = "https:";
    }
    if (hashes.length > 0) {
        finalOptions.serverCertificateHashes = hashes;
    }
    const quic = new WebTransport(finalUrl, finalOptions);
    // Both .ready and .closed reject on failure; catch .closed to avoid an unhandled rejection.
    quic.closed.catch(() => { });
    // Wait for the WebTransport to connect, or for the cancel promise to resolve.
    // Close the connection if we lost the race.
    const loaded = await Promise.race([quic.ready.then(() => true), cancel]);
    if (!loaded) {
        quic.close();
        return undefined;
    }
    return quic;
}
// TODO accept arguments to control the port/path used.
async function connectWebSocket(url, delay, cancel) {
    const timer = new Promise((resolve) => setTimeout(resolve, delay));
    const active = await Promise.race([cancel, timer.then(() => true)]);
    if (!active)
        return undefined;
    // moq-transport-18 and newer are pinned to qmux-01. Every other ALPN we
    // support is currently negotiated as `qmux-00.{alpn}` on the wire, but we
    // don't want to lock that in: set the value to `null` so the polyfill
    // advertises every QMux draft it knows about and the server picks one.
    // Insertion order is the negotiation preference on the wire.
    const versions = {
        // Lite.ALPN_07_WIP omitted on purpose: lite-07 is work-in-progress, not advertised by default.
        [Lite.ALPN_06]: null,
        [Lite.ALPN_05]: null,
        [Lite.ALPN_04]: null,
        [Lite.ALPN_03]: null,
        [Lite.ALPN]: null,
        [Ietf.ALPN.DRAFT_22]: "qmux-01",
        [Ietf.ALPN.DRAFT_21]: "qmux-01",
        [Ietf.ALPN.DRAFT_20]: "qmux-01",
        [Ietf.ALPN.DRAFT_19]: "qmux-01",
        [Ietf.ALPN.DRAFT_18]: "qmux-01",
        [Ietf.ALPN.DRAFT_17]: null,
        [Ietf.ALPN.DRAFT_16]: null,
        [Ietf.ALPN.DRAFT_15]: null,
    };
    // The default (`requireProtocol: false`) also advertises bare `qmux-01`,
    // `qmux-00`, and `webtransport` so we still interop with relays that only
    // know a wire-format version (today's moq-relay only accepts bare
    // `webtransport`).
    const quic = new Session(url, {
        protocols: Object.keys(versions),
        versions,
    });
    // Wait for the WebSocket to connect, or for the cancel promise to resolve.
    // `ready` rejects on a refused/failed connection, so a throw here is the caller's
    // cue to retry; a lost cancel race instead resolves and we close the loser.
    const loaded = await Promise.race([quic.ready.then(() => true), cancel]);
    if (!loaded) {
        quic.close();
        return undefined;
    }
    return quic;
}
//# sourceMappingURL=connect.js.map