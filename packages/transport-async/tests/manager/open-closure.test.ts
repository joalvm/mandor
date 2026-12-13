import { afterEach, describe, expect, it } from 'vitest';

import { openClosureOf } from '../../src/manager/open-closure.js';
import { SocketOpenError } from '../../src/manager/socket-open-error.js';
import { endGraphqlSessions, GRAPHQL } from '../support/graphql-manager.js';
import { startGraphqlServer } from '../support/graphql-server.js';
import { watchManager } from '../support/manager-watch.js';

const CLOSURE = { code: 4403, reason: 'Forbidden' };

afterEach(endGraphqlSessions);

describe('the close that ended a socket before it opened', () => {
    it('is kept by the transports whose close codes say why', () => {
        expect(openClosureOf('graphql', CLOSURE)).toEqual(CLOSURE);
    });

    it('is dropped by the transports whose close codes mean nothing in particular', () => {
        expect(openClosureOf('websocket', CLOSURE)).toBeUndefined();
        expect(openClosureOf('socketio', CLOSURE)).toBeUndefined();
    });

    /** A server that refuses the `connection_init` closes the socket before the ack: the open fails with that code. */
    it('rides on the refusal of a GraphQL open, so the window can say why', async () => {
        const server = await startGraphqlServer({ accepts: () => false });
        const watch = watchManager();

        try {
            const opened = watch.manager.open({ ...GRAPHQL, url: server.url });

            await expect(opened).rejects.toBeInstanceOf(SocketOpenError);
            await expect(opened).rejects.toMatchObject({
                closure: { code: 4403, reason: expect.any(String) as string },
            });
        } finally {
            watch.manager.disposeAll();
            await server.close();
        }
    });
});
