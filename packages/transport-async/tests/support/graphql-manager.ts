import { startGraphqlServer, type GraphqlServer } from './graphql-server.js';
import { watchManager, type ManagerWatch } from './manager-watch.js';

export const GRAPHQL = { transport: 'graphql', connectionId: 'api' } as const;

export const FAST_RECONNECT = {
    baseMs: 5,
    ceilingMs: 10,
    maxAttempts: Number.POSITIVE_INFINITY,
    spread: 0,
};

/** A manager with one GraphQL connection open against a real server, both alive until `endGraphqlSessions`. */
export type GraphqlSession = { server: GraphqlServer; watch: ManagerWatch };

const sessions: GraphqlSession[] = [];

export async function openGraphqlManager(
    options: Parameters<typeof watchManager>[0] = {},
): Promise<GraphqlSession> {
    const server = await startGraphqlServer();
    const watch = watchManager(options);

    sessions.push({ server, watch });
    await watch.manager.open({ ...GRAPHQL, url: server.url });

    return { server, watch };
}

/** Closes every session a test opened: the managers first, so no socket outlives its server. */
export async function endGraphqlSessions(): Promise<void> {
    for (const { server, watch } of sessions.splice(0)) {
        watch.manager.disposeAll();
        await server.close();
    }
}

/** What the timeline shows of the operations: the direction, the kind of each frame and its operation. */
export function timelineOf(watch: ManagerWatch): string[] {
    return watch.records.map((record) =>
        `${record.direction} ${record.graphql?.message ?? '-'} ${record.graphql?.operationId ?? ''}`.trim(),
    );
}
