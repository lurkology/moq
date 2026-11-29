import * as Message from "./message.js";
import { Version } from "./version.js";
function guardGoaway(version) {
    switch (version) {
        case Version.DRAFT_01:
        case Version.DRAFT_02:
        case Version.DRAFT_03:
            throw new Error("goaway not supported for this version");
        default:
            break;
    }
}
/// Sent to gracefully shut down a session and optionally redirect to a new URI.
///
/// Lite04+ only.
export class Goaway {
    uri;
    constructor(uri) {
        this.uri = uri;
    }
    async #encode(w) {
        await w.string(this.uri);
    }
    static async #decode(r) {
        const uri = await r.string();
        // The URI is capped at 8,192 bytes, matching the IETF wire and the Rust
        // decoder; a longer one is a protocol violation.
        if (new TextEncoder().encode(uri).byteLength > 8192) {
            throw new Error("GOAWAY URI exceeds 8,192 bytes");
        }
        return new Goaway(uri);
    }
    async encode(w, version) {
        guardGoaway(version);
        return Message.encode(w, this.#encode.bind(this));
    }
    static async decode(r, version) {
        guardGoaway(version);
        return Message.decode(r, Goaway.#decode);
    }
}
//# sourceMappingURL=goaway.js.map