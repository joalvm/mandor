import { afterEach, describe, expect, it } from 'vitest';

import { startClosingWsServer } from '../support/closing-ws-server.js';
import { GRAPHQL } from '../support/graphql-manager.js';
import { watchManager, type ManagerWatch } from '../support/manager-watch.js';
import type { Closable } from '../support/network-servers.js';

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
