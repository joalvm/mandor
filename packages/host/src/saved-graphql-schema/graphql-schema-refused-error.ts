import type { ErrorCode } from '@mandor/ipc';

/**
 * A file the user picked that holds no schema Mandor keeps, with the code the window explains it
 * by. The detail is what the parser said, for the log.
 */
export class GraphqlSchemaRefusedError extends Error {
    readonly code: ErrorCode;

    constructor(code: ErrorCode, detail: string) {
        super(detail);
        this.name = 'GraphqlSchemaRefusedError';
        this.code = code;
    }
}
