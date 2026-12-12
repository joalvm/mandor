import { useIntrospectedSchema } from '@mandor/graphql-editor';
import type { Connection } from '@mandor/schema';

import { asyncBridge } from '../../../app/async-bridge.js';
import { useWorkspaceScope } from './useWorkspaceScope.js';

/**
 * The schema the server of a GraphQL connection answers with: the one kept for what the
 * connection dials, read when it is first looked at and again whenever the url or the
 * environment change. The server is asked through the open socket, by hand; with the socket shut
 * the ask fails and says so, and what was kept stays. Off while the connection reads a schema
 * saved in the workspace instead, which then reads and asks nothing.
 */
export function useConnectionGraphqlSchema(
    connection: Connection,
): ReturnType<typeof useIntrospectedSchema> {
    const workspaceId = useWorkspaceScope()?.workspaceId;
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

    return useIntrospectedSchema({
        asking: connection.graphql?.schema === undefined,
        introspect: () => asyncBridge.ws.introspectGraphqlSchema(input()),
        place,
        read: () => asyncBridge.ws.readGraphqlSchema(input()),
    });
}
