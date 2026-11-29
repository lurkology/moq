import * as Message from "./message.js";
import { SetupOptions } from "./parameters.js";
import { Version } from "./version.js";
// Draft-17 unified SETUP message (0x2F00)
export class Setup {
    static id = 0x2f00;
    parameters;
    constructor({ parameters = new SetupOptions() } = {}) {
        this.parameters = parameters;
    }
    async #encode(w, version) {
        await this.parameters.encode(w, version);
    }
    async encode(w, version) {
        return Message.encode(w, (mw) => this.#encode(mw, version));
    }
    static async #decode(r, version) {
        const parameters = await SetupOptions.decode(r, version);
        return new Setup({ parameters });
    }
    static async decode(r, version) {
        return Message.decode(r, (mr) => Setup.#decode(mr, version));
    }
}
const MAX_VERSIONS = 128;
export class ClientSetup {
    static id = 0x20;
    versions;
    parameters;
    constructor({ versions, parameters = new SetupOptions() }) {
        this.versions = versions;
        this.parameters = parameters;
    }
    async #encode(w, version) {
        if (version === Version.DRAFT_15 || version === Version.DRAFT_16) {
            // Draft15+: no versions list, just parameters
            await this.parameters.encode(w, version);
        }
        else if (version === Version.DRAFT_14) {
            await w.u53(this.versions.length);
            for (const v of this.versions) {
                await w.u53(v);
            }
            await this.parameters.encode(w, version);
        }
        else {
            // d17 uses unified Setup, not ClientSetup
            throw new Error("ClientSetup not used for this version");
        }
    }
    async encode(w, version) {
        return Message.encode(w, (mw) => this.#encode(mw, version));
    }
    static async #decode(r, version) {
        if (version === Version.DRAFT_15 || version === Version.DRAFT_16) {
            // Draft15+: no versions list, just parameters
            const parameters = await SetupOptions.decode(r, version);
            return new ClientSetup({ versions: [version], parameters });
        }
        else if (version === Version.DRAFT_14) {
            // Number of supported versions
            const numVersions = await r.u53();
            if (numVersions > MAX_VERSIONS) {
                throw new Error(`too many versions: ${numVersions}`);
            }
            const supportedVersions = [];
            for (let i = 0; i < numVersions; i++) {
                const v = await r.u53();
                supportedVersions.push(v);
            }
            const parameters = await SetupOptions.decode(r, version);
            return new ClientSetup({ versions: supportedVersions, parameters });
        }
        else {
            // d17 uses unified Setup, not ClientSetup
            throw new Error("ClientSetup not used for this version");
        }
    }
    static async decode(r, version) {
        return Message.decode(r, (mr) => ClientSetup.#decode(mr, version));
    }
}
export class ServerSetup {
    static id = 0x21;
    version;
    parameters;
    constructor({ version, parameters = new SetupOptions() }) {
        this.version = version;
        this.parameters = parameters;
    }
    async #encode(w, version) {
        if (version === Version.DRAFT_15 || version === Version.DRAFT_16) {
            // Draft15+: no version field, just parameters
            await this.parameters.encode(w, version);
        }
        else if (version === Version.DRAFT_14) {
            await w.u53(this.version);
            await this.parameters.encode(w, version);
        }
        else {
            // d17 uses unified Setup, not ServerSetup
            throw new Error("ServerSetup not used for this version");
        }
    }
    async encode(w, version) {
        return Message.encode(w, (mw) => this.#encode(mw, version));
    }
    static async #decode(r, version) {
        if (version === Version.DRAFT_15 || version === Version.DRAFT_16) {
            // Draft15+: no version field, just parameters
            const parameters = await SetupOptions.decode(r, version);
            return new ServerSetup({ version, parameters });
        }
        else if (version === Version.DRAFT_14) {
            const selectedVersion = await r.u53();
            const parameters = await SetupOptions.decode(r, version);
            return new ServerSetup({ version: selectedVersion, parameters });
        }
        else {
            // d17 uses unified Setup, not ServerSetup
            throw new Error("ServerSetup not used for this version");
        }
    }
    static async decode(r, version) {
        return Message.decode(r, (mr) => ServerSetup.#decode(mr, version));
    }
}
//# sourceMappingURL=setup.js.map