import type { Reader, Writer } from "../stream.ts";
import { SetupOptions } from "./parameters.ts";
import { type IetfVersion } from "./version.ts";
export declare class Setup {
    #private;
    static id: number;
    parameters: SetupOptions;
    constructor({ parameters }?: {
        parameters?: SetupOptions;
    });
    encode(w: Writer, version: IetfVersion): Promise<void>;
    static decode(r: Reader, version: IetfVersion): Promise<Setup>;
}
export declare class ClientSetup {
    #private;
    static id: number;
    versions: number[];
    parameters: SetupOptions;
    constructor({ versions, parameters }: {
        versions: number[];
        parameters?: SetupOptions;
    });
    encode(w: Writer, version: IetfVersion): Promise<void>;
    static decode(r: Reader, version: IetfVersion): Promise<ClientSetup>;
}
export declare class ServerSetup {
    #private;
    static id: number;
    version: number;
    parameters: SetupOptions;
    constructor({ version, parameters }: {
        version: number;
        parameters?: SetupOptions;
    });
    encode(w: Writer, version: IetfVersion): Promise<void>;
    static decode(r: Reader, version: IetfVersion): Promise<ServerSetup>;
}
//# sourceMappingURL=setup.d.ts.map