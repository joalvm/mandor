import { afterEach, describe, expect, it } from 'vitest';

import { startAckOnlyServer, type ScriptedServer } from '../support/graphql-scripted-server.js';
import { GRAPHQL } from '../support/graphql-manager.js';
import { watchManager, type ManagerWatch } from '../support/manager-watch.js';
import { waitFor } from '../support/wait-for.js';

let scripted: ScriptedServer | undefined;
let watched: ManagerWatch | undefined;

afterEach(async () => {
    watched?.manager.disposeAll();
    await scripted?.close();
    scripted = undefined;
    watched = undefined;
});

/** The frames the server got for one operation, by their type. */
function typesFor(server: ScriptedServer, operationId: string): string[] {
    return server
        .received()
        .map((text) => JSON.parse(text) as { type: string; id?: string })
        .filter((frame) => frame.id === operationId)
        .map((frame) => frame.type);
}

describe('an operation that asks for its answer and gets none', () => {
    it('gives up after its deadline, tells the server, and leaves the timeline alone', async () => {
        const server = await startAckOnlyServer();

        scripted = server;
        watched = watchManager();
        await watched.manager.open({ ...GRAPHQL, url: server.url });

        const failure = await watched.manager
            .startOperation({
                connectionId: 'api',
                operationId: 'silent-late',
                payload: { query: '{ hello }' },
                silent: true,
                timeoutMs: 50, // timing-policy: the answer deadline is the rule under test
            })
            .catch((error: unknown) => error);

        expect(failure).toMatchObject({ name: 'OperationError', reason: 'timeout' });
        await waitFor(() => {
            expect(typesFor(server, 'silent-late')).toEqual(['subscribe', 'complete']);
        });
        expect(watched.records.filter((record) => record.data.includes('silent-late'))).toEqual([]);
    });

    it('does not give up once the server answered', async () => {
        const server = await startAckOnlyServer();

        scripted = server;
        watched = watchManager();
        await watched.manager.open({ ...GRAPHQL, url: server.url });

        const asking = watched.manager.startOperation({
            connectionId: 'api',
            operationId: 'silent-quick',
            payload: { query: '{ hello }' },
            silent: true,
            timeoutMs: 50, // timing-policy: the answer deadline is the rule under test
        });

        await waitFor(() => {
            expect(typesFor(server, 'silent-quick')).toEqual(['subscribe']);
        });

        for (const socket of server.clients()) {
            socket.send('{"type":"next","id":"silent-quick","payload":{"data":{"hello":"x"}}}');
        }

        expect(await asking).toEqual({ data: { hello: 'x' } });

        await new Promise((resolve) => {
            // timing-policy: a deadline that must not fire is proved only by letting it pass
            setTimeout(resolve, 150);
        });

        expect(typesFor(server, 'silent-quick')).toEqual(['subscribe']);
    });
});
