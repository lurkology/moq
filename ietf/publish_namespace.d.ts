import type * as Path from "../path.ts";
import type { Reader, Writer } from "../stream.ts";
import * as Cluster from "./cluster.ts";
import { type IetfVersion } from "./version.ts";
export declare class PublishNamespace {
    #private;
    static id: number;
    requestId: bigint;
    trackNamespace: Path.Valid;
    /** The MoQ Cluster parameters (see {@link Cluster}). Set on a session that negotiated
     * the extension and `undefined` on one that did not, which is what decides whether they
     * appear on the wire at all. */
    cluster?: Cluster.Advert;
    constructor({ requestId, trackNamespace, cluster, }: {
        requestId: bigint;
        trackNamespace: Path.Valid;
        cluster?: Cluster.Advert;
    });
    encode(w: Writer, version: IetfVersion): Promise<void>;
    /**
     * Decode the message, expecting the cluster parameters when the session negotiated the
     * extension.
     *
     * The negotiation is session state rather than anything in the message, so the caller
     * supplies it. A negotiated session that omits HOP_PATH is a protocol violation, which
     * surfaces here as a throw.
     */
    static decode(r: Reader, version: IetfVersion, negotiated?: boolean): Promise<PublishNamespace>;
}
/**
 * REQUEST_UPDATE (0x02) on a PUBLISH_NAMESPACE stream: the cluster parameters that
 * changed (draft-lcurley-moq-cluster, Updating an Advertisement).
 *
 * Draft-17+ only: the extension negotiates on nothing earlier. The publisher sends one when
 * a forwarded route's price or hop chain moves behind the same original publisher.
 */
export declare class PublishNamespaceUpdate {
    #private;
    static id: number;
    /** The update's own Request ID; every REQUEST_UPDATE consumes one. */
    requestId: bigint;
    update: Cluster.Update;
    constructor({ requestId, update }: {
        requestId: bigint;
        update: Cluster.Update;
    });
    encode(w: Writer, version: IetfVersion): Promise<void>;
    /**
     * Decode the message. A truncated or trailing body, a draft with no such message, or a
     * malformed parameter block surfaces as a {@link ProtocolViolation}, which the session
     * dispatch closes over. A stream reset or session ending remains transport-local.
     */
    static decode(r: Reader, version: IetfVersion): Promise<PublishNamespaceUpdate>;
}
export declare class PublishNamespaceOk {
    #private;
    static id: number;
    requestId: bigint;
    constructor({ requestId }: {
        requestId: bigint;
    });
    encode(w: Writer, _version: IetfVersion): Promise<void>;
    static decode(r: Reader, _version: IetfVersion): Promise<PublishNamespaceOk>;
}
export declare class PublishNamespaceError {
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
    static decode(r: Reader, _version: IetfVersion): Promise<PublishNamespaceError>;
}
export declare class PublishNamespaceCancel {
    #private;
    static id: number;
    trackNamespace: Path.Valid;
    requestId: bigint;
    errorCode: number;
    reasonPhrase: string;
    constructor({ trackNamespace, errorCode, reasonPhrase, requestId, }?: {
        trackNamespace?: Path.Valid;
        errorCode?: number;
        reasonPhrase?: string;
        requestId?: bigint;
    });
    encode(w: Writer, version: IetfVersion): Promise<void>;
    static decode(r: Reader, version: IetfVersion): Promise<PublishNamespaceCancel>;
}
export declare class PublishNamespaceDone {
    #private;
    static readonly id = 9;
    trackNamespace: Path.Valid;
    requestId: bigint;
    constructor({ trackNamespace, requestId, }?: {
        trackNamespace?: Path.Valid;
        requestId?: bigint;
    });
    encode(w: Writer, version: IetfVersion): Promise<void>;
    static decode(r: Reader, version: IetfVersion): Promise<PublishNamespaceDone>;
}
//# sourceMappingURL=publish_namespace.d.ts.map