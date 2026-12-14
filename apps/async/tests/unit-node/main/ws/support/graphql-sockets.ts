import { randomUUID } from 'node:crypto';

import { CHANNELS, type Empty, type Result } from '@mandor/ipc';
import { expect, vi } from 'vitest';

import {
    startGraphqlServer,
    type GraphqlServer,
} from '../../../../../../../packages/transport-async/tests/support/graphql-server.js';

import { startScriptSockets, type ScriptSockets } from './script-sockets.js';

/** The handlers of the sockets, with a real GraphQL server on loopback for them to dial. */
export type GraphqlSockets = ScriptSockets & {
    server: GraphqlServer;
    /** Opens the connection `echo` as GraphQL against the server, with these options of its own. */
    openGraphql: (graphql?: Record<string, unknown>) => Promise<Result<Empty>>;
    /** Opens it and waits until the server has confirmed the greeting. */
    openAndWait: (graphql?: Record<string, unknown>) => Promise<void>;
    /** One operation of the connection `echo`, as the window sends it. */
    start: (query: string, operationId?: string, variables?: string) => Promise<Result<Empty>>;
    stopOperation: (operationId: string) => Promise<Result<Empty>>;
};

export async function startGraphqlSockets(): Promise<GraphqlSockets> {
    const sockets = await startScriptSockets();
    const server = await startGraphqlServer();

    function openGraphql(graphql?: Record<string, unknown>): Promise<Result<Empty>> {
        return sockets.open({
            transport: 'graphql',
            template: { url: server.url },
            ...(graphql === undefined ? {} : { graphql }),
        });
    }

    return {
        ...sockets,
        server,
        openGraphql,
        openAndWait: async (graphql) => {
            await openGraphql(graphql);
            await vi.waitFor(
                () => {
                    expect(sockets.states()).toContain('open');
                },
                { timeout: 5_000 },
            );
        },
        start: (query, operationId = randomUUID(), variables = '') =>
            sockets.ipc.call(CHANNELS.wsOperationStart, {
                connectionId: 'echo',
                workspaceId: 'payments',
                operationId,
                block: { query, variables },
                origin: 'Watch orders',
                itemPath: null,
            }) as Promise<Result<Empty>>,
        stopOperation: (operationId) =>
            sockets.ipc.call(CHANNELS.wsOperationStop, {
                connectionId: 'echo',
                operationId,
            }) as Promise<Result<Empty>>,
        stop: async () => {
            await sockets.stop();
            await server.close();
        },
    };
}
