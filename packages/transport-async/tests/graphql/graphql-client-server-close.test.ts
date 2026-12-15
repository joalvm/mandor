import { describe, expect, it } from 'vitest';

import { startClosingWsServer } from '../support/closing-ws-server.js';
import { watchGraphqlClient } from '../support/graphql-client-watch.js';
import { waitFor } from '../support/wait-for.js';

/** A server that accepts the greeting, and at once asks the client to go and holds the line. */
const ACK_THEN_GO = {
    protocol: 'graphql-transport-ws',
    greeting: '{"type":"connection_ack"}',
    closeAfter: 1,
};

describe('GraphqlClient after the server asked it to go', () => {
    /**
     * Its socket is closing underneath while the client still reads as open: a ping of the
     * keepalive written then would throw in a timer, with nobody to catch it. It goes nowhere,
     * and the pong that never comes drops the line.
     */
    it('sends no ping while it answers the closing frame of the server', async () => {
        const server = await startClosingWsServer(ACK_THEN_GO);
        const watched = watchGraphqlClient(server.url, {
            keepalive: { intervalMs: 10, pongTimeoutMs: 30 },
        });

        try {
            watched.client.open();
            await waitFor(() => {
                expect(watched.states).toContain('closed');
            });

            expect(watched.sent.map((frame) => frame.graphql.kind)).toEqual(['init']);
        } finally {
            watched.client.dispose();
            await server.close();
        }
    });
});
