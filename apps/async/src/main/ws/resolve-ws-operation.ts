import { graphqlOperationRequest } from '@mandor/graphql';
import type { WsOperationStartRequest } from '@mandor/ipc';
import { type EnvironmentPlace, environmentScope, variableScopeOf } from '@mandor/runner';
import { itemParentOf } from '@mandor/schema';

import { resolverOf, type SentThrough } from './resolve-ws-send.js';
import type { SocketStartOperation } from './socket-manager.js';

/**
 * The operation the port puts on the wire, built here and only here. The renderer hands over the
 * block as written and where it belongs, never resolved text. Only the variables resolve: the
 * query is GraphQL as written, its `$name` are not ours and a `{{` in it is a string.
 *
 * A subscription goes, since a socket is what it lives on. What cannot go is a query that does
 * not parse and variables that are not an object, which throw a `GraphqlPayloadError`: the common
 * servers close the whole line on them, and every operation running on it with it.
 */
export async function resolveWsOperation(
    place: EnvironmentPlace,
    input: WsOperationStartRequest,
    socket: SentThrough,
): Promise<SocketStartOperation> {
    const scope = await environmentScope(
        place,
        input.workspaceId,
        socket.environmentId,
        itemParentOf(input.itemPath),
    );
    const resolve = resolverOf(variableScopeOf(scope), socket.secretsOff);
    const { query, variables, operationName } = input.block;

    return {
        connectionId: input.connectionId,
        operationId: input.operationId,
        payload: graphqlOperationRequest(
            { query, variables: resolve(variables), operationName },
            { subscriptions: true, asWritten: false },
        ),
        origin: input.origin ?? undefined,
    };
}
