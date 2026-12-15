import { afterEach, describe, expect, it } from 'vitest';

import { startClosingWsServer } from '../support/closing-ws-server.js';
import { GRAPHQL, timelineOf } from '../support/graphql-manager.js';
import { watchManager, type ManagerWatch } from '../support/manager-watch.js';
import type { Closable } from '../support/network-servers.js';
import { waitFor } from '../support/wait-for.js';

let server: Closable | undefined;
let watched: ManagerWatch | undefined;

afterEach(async () => {
    watched?.manager.disposeAll();
    await server?.close();
    server = undefined;
    watched = undefined;
});

/** Its socket closes underneath while the connection still reads as open: nothing may be written. */
describe('a GraphQL connection whose server asked it to go', () => {
    it('refuses an operation it cannot write, and loses no operation it never started', async () => {
        const closing = await startClosingWsServer({
            protocol: 'graphql-transport-ws',
            greeting: '{"type":"connection_ack"}',
            closeAfter: 1,
        });

        server = closing;
        watched = watchManager();
        await watched.manager.open({ ...GRAPHQL, url: closing.url });
        await waitFor(() => {
            expect(closing.answered()).toBe(true);
        });

        await expect(
            watched.manager.startOperation({
                connectionId: 'api',
                operationId: 'never-left',
                payload: { query: 'subscription { tick }' },
            }),
        ).rejects.toThrow();
        await closing.close();
        server = undefined;
        await waitFor(() => {
            expect(watched?.states.at(-1)?.state).not.toBe('open');
        });

        expect(timelineOf(watched)).not.toContain('out lost never-left');
    });

    /** The deadline of a silent operation lands in a timer: a stop written then would throw there. */
    it('gives up a silent operation whose deadline passes, without telling a server that is gone', async () => {
        const closing = await startClosingWsServer({
            protocol: 'graphql-transport-ws',
            greeting: '{"type":"connection_ack"}',
            closeAfter: 2,
        });

        server = closing;
        watched = watchManager();
        await watched.manager.open({ ...GRAPHQL, url: closing.url });

        const failure = await watched.manager
            .startOperation({
                connectionId: 'api',
                operationId: 'silent-late',
                payload: { query: '{ hello }' },
                silent: true,
                timeoutMs: 50, // timing-policy: the answer deadline is the rule under test
            })
            .catch((error: unknown) => error);

        expect(closing.answered()).toBe(true);
        expect(failure).toMatchObject({ name: 'OperationError', reason: 'timeout' });
    });
});
