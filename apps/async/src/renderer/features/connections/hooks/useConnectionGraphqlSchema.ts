import {
    useIntrospectedSchema,
    useSavedGraphqlSchema,
    type GraphqlSchemaAsk,
} from '@mandor/graphql-editor';
import type { Connection } from '@mandor/schema';

import { asyncBridge } from '../../../app/async-bridge.js';
import { useWorkspaceScope } from './useWorkspaceScope.js';

/**
 * The schema a GraphQL connection reads: the one of the workspace it chose, or else what its
 * server answers. Only one of the two is read; the other stays quiet. The server is asked through
 * the open socket, by hand, once what was kept for the url and the environment has been read;
 * with the socket shut the ask fails and says so, and what was kept stays.
 */
export function useConnectionGraphqlSchema(connection: Connection): GraphqlSchemaAsk {
    const workspaceId = useWorkspaceScope()?.workspaceId;
    const chosen = connection.graphql?.schema;
    const environmentId = connection.environmentId ?? null;
    const place =
        workspaceId === undefined
            ? null
            : JSON.stringify([connection.id, environmentId, connection.url, workspaceId]);
    const input = () => ({
        connectionId: connection.id,
        environmentId,
        url: connection.url,
        workspaceId: workspaceId ?? '',
    });
    const introspected = useIntrospectedSchema({
        asking: chosen === undefined,
        introspect: () => asyncBridge.ws.introspectGraphqlSchema(input()),
        place,
        read: () => asyncBridge.ws.readGraphqlSchema(input()),
    });
    const saved = useSavedGraphqlSchema(workspaceId, chosen);

    return chosen === undefined ? introspected : saved;
}
