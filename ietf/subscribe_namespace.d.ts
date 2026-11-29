import type * as Path from "../path.ts";
import type { Reader, Writer } from "../stream.ts";
import * as Cluster from "./cluster.ts";
import { type IetfVersion } from "./version.ts";
export declare class SubscribeNamespace {
    #private;
    static id: number;
    namespace: Path.Valid;
    requestId: bigint;
    /** MoQ Hidden: also advertise hidden namespaces. Only sent to a peer that declared it. */
    hidden: boolean;
    constructor({ namespace, requestId, hidden, }: {
        namespace: Path.Valid;
        requestId: bigint;
        hidden?: boolean;
    });
    encode(w: Writer, version: IetfVersion): Promise<void>;
    static decode(r: Reader, version: IetfVersion): Promise<SubscribeNamespace>;
}
export declare class SubscribeNamespaceLegacy {
    #private;
    static id: number;
    namespace: Path.Valid;
    requestId: bigint;
    subscribeOptions: number;
    /** MoQ Hidden: see {@link SubscribeNamespace.hidden}. */
    hidden: boolean;
    constructor({ namespace, requestId, subscribeOptions, hidden, }: {
        namespace: Path.Valid;
        requestId: bigint;
        subscribeOptions?: number;
        hidden?: boolean;
    });
    encode(w: Writer, version: IetfVersion): Promise<void>;
    static decode(r: Reader, version: IetfVersion): Promise<SubscribeNamespaceLegacy>;
}
export declare const SUBSCRIBE_TRACKS_ID = 81;
export declare class SubscribeNamespaceOk {
    #private;
    static id: number;
    requestId: bigint;
    constructor({ requestId }: {
        requestId: bigint;
    });
    encode(w: Writer, _version: IetfVersion): Promise<void>;
    static decode(r: Reader, _version: IetfVersion): Promise<SubscribeNamespaceOk>;
}
export declare class SubscribeNamespaceError {
    #private;
    static id: number;
    requestId: bigint;
    errorCode: number;
    reasonPhrase: string;
    constructor({ requestId, errorCode, reasonPhrase, }: {
        requestId: bigint;
        errorCode: number;
        reasonPhrase: string;
    });
    encode(w: Writer, _version: IetfVersion): Promise<void>;
    static decode(r: Reader, _version: IetfVersion): Promise<SubscribeNamespaceError>;
}
export declare class UnsubscribeNamespace {
    #private;
    static id: number;
    requestId: bigint;
    constructor({ requestId }: {
        requestId: bigint;
    });
    encode(w: Writer, _version: IetfVersion): Promise<void>;
    static decode(r: Reader, _version: IetfVersion): Promise<UnsubscribeNamespace>;
}
/**
 * NAMESPACE message (0x08), v16+, sent on the SUBSCRIBE_NAMESPACE bidi stream.
 *
 * The base message carries only the suffix. A session that negotiated the MoQ Cluster
 * extension uses the extended form instead, which appends a Parameters field so the
 * advertisement can carry its HOP_PATH and ROUTE_COST (see `cluster.ts`).
 */
export declare class SubscribeNamespaceEntry {
    #private;
    static id: number;
    suffix: Path.Valid;
    /**
     * The MoQ Cluster parameters. Set selects the extended form, `undefined` the base one.
     * An endpoint must not append them on a session that did not negotiate.
     */
    cluster?: Cluster.Advert;
    constructor({ suffix, cluster }: {
        suffix: Path.Valid;
        cluster?: Cluster.Advert;
    });
    encode(w: Writer, version: IetfVersion): Promise<void>;
    /**
     * Decode the message, expecting the extended form when the session negotiated the MoQ
     * Cluster extension. See {@link PublishNamespace.decode}.
     */
    static decode(r: Reader, version: IetfVersion, negotiated?: boolean): Promise<SubscribeNamespaceEntry>;
}
export declare class SubscribeNamespaceEntryDone {
    #private;
    static id: number;
    suffix: Path.Valid;
    constructor({ suffix }: {
        suffix: Path.Valid;
    });
    encode(w: Writer, _version: IetfVersion): Promise<void>;
    static decode(r: Reader, _version: IetfVersion): Promise<SubscribeNamespaceEntryDone>;
}
export declare class PublishBlocked {
    #private;
    static id: number;
    suffix: Path.Valid;
    trackName: string;
    constructor({ suffix, trackName }: {
        suffix: Path.Valid;
        trackName: string;
    });
    encode(w: Writer, _version: IetfVersion): Promise<void>;
    static decode(r: Reader, _version: IetfVersion): Promise<PublishBlocked>;
}
//# sourceMappingURL=subscribe_namespace.d.ts.map