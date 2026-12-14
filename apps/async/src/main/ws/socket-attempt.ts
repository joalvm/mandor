import {
    failure,
    graphqlCloseError,
    success,
    WS_FAILURE_CODE,
    type Empty,
    type ErrorCode,
    type Result,
} from '@mandor/ipc';

import { failureOf } from '@mandor/host';
import { GraphqlPayloadError } from '@mandor/graphql';
import { AuthTokenError, NetworkFileError, UnsupportedProxyError } from '@mandor/runner';
import { OperationError, SocketOpenCancelledError, SocketOpenError } from '@mandor/transport-async';

import { GraphqlConnectionParamsError } from './graphql-connection-params-error.js';

/** The failures with a code of their own: the interface says why, not just that. */
const SAID_BY_HOST = [AuthTokenError, NetworkFileError, UnsupportedProxyError];

type CodedBy = { error: abstract new (...args: never[]) => Error; code: ErrorCode };

/**
 * What a GraphQL connection refuses with a code of its own: parameters that are no object stop
 * the open, and an operation the payload cannot be built for, or sent over a connection that
 * speaks no GraphQL, is a bad request. A socket the person closed while it dialled was not
 * refused by anyone: the window reads that code as a choice, not as a fault.
 */
const CODE_OF_CLASS: readonly CodedBy[] = [
    { error: SocketOpenCancelledError, code: 'ws-open-cancelled' },
    { error: GraphqlConnectionParamsError, code: 'graphql-connection-params-invalid' },
    { error: GraphqlPayloadError, code: 'bad-request' },
    { error: OperationError, code: 'bad-request' },
];

/**
 * What a socket that never opened is explained by: the code the server closed it with, when the
 * protocol gives that code a meaning — a GraphQL server refusing the `connection_init` — or else
 * the reason the attempt failed for.
 */
function openFailureCode(error: SocketOpenError): ErrorCode {
    const closed = error.closure === undefined ? undefined : graphqlCloseError(error.closure.code);

    return closed ?? WS_FAILURE_CODE[error.reason];
}

/** The socket channels give nothing back, so only the refusal ever carries anything. */
export async function socketAttempt(
    code: ErrorCode,
    act: () => Promise<void>,
): Promise<Result<Empty>> {
    try {
        await act();

        return success({});
    } catch (error) {
        const said = SAID_BY_HOST.some((known) => error instanceof known);

        // A socket that ended before it opened says why: the window words each reason apart.
        if (error instanceof SocketOpenError) {
            return failure(openFailureCode(error), error.message);
        }

        const coded = CODE_OF_CLASS.find((entry) => error instanceof entry.error);

        if (coded !== undefined) {
            return failure(coded.code, error instanceof Error ? error.message : String(error));
        }

        return said ? failureOf(error) : failure(code, String(error));
    }
}
