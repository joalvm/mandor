import type { ErrorCode } from '@mandor/ipc';

/** How a GraphQL socket ended: the close code and the words the server sent with it. */
export type GraphqlClosure = { code: number; reason: string };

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

/**
 * The error a GraphQL close explains itself with. A code outside the table reads as a lost
 * connection, and the message keeps the number and the words the server sent, as it said them.
 */
export function graphqlCloseFault(closure: GraphqlClosure): {
    code: ErrorCode;
    message: string;
    known: boolean;
} {
    const code = CLOSE_CODE_ERRORS.get(closure.code);

    return {
        code: code ?? 'ws-connection-lost',
        known: code !== undefined,
        message: `${String(closure.code)} ${closure.reason}`.trim(),
    };
}
