import type { ErrorCode } from '../result/error-code.js';

/**
 * What each close code of `graphql-ws` (its `CloseCode`) says, as the error that explains it. A
 * person who reads "Unauthorized" knows what to fix; a bare 4401 asks them to look it up.
 */
const CLOSE_CODE_ERRORS: ReadonlyMap<number, ErrorCode> = new Map([
    [4400, 'graphql-closed-bad-request'],
    [4401, 'graphql-closed-unauthorized'],
    [4403, 'graphql-closed-forbidden'],
    [4406, 'graphql-closed-subprotocol'],
    [4408, 'graphql-closed-init-timeout'],
    [4409, 'graphql-closed-already-subscribed'],
    [4429, 'graphql-closed-too-many-inits'],
    [4500, 'graphql-closed-server-error'],
    [4504, 'graphql-closed-ack-timeout'],
]);

/** The error a close code of the GraphQL protocol explains itself with, or none for any other code. */
export function graphqlCloseError(code: number): ErrorCode | undefined {
    return CLOSE_CODE_ERRORS.get(code);
}
