import { graphqlCloseError, type ErrorCode } from '@mandor/ipc';

/** How a GraphQL socket ended: the close code and the words the server sent with it. */
export type GraphqlClosure = { code: number; reason: string };

/**
 * The error a GraphQL close explains itself with. A code outside the table reads as a lost
 * connection, and the message keeps the number and the words the server sent, as it said them.
 */
export function graphqlCloseFault(closure: GraphqlClosure): {
    code: ErrorCode;
    message: string;
    known: boolean;
} {
    const code = graphqlCloseError(closure.code);

    return {
        code: code ?? 'ws-connection-lost',
        known: code !== undefined,
        message: `${String(closure.code)} ${closure.reason}`.trim(),
    };
}
