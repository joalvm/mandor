import { describe, expect, it } from 'vitest';

import { WsClientError } from '../../src/client/ws-client-error.js';
import { startClosingWsServer } from '../support/closing-ws-server.js';
import { waitFor } from '../support/wait-for.js';
import { watchWsClient } from '../support/ws-client-watch.js';

describe('WsClient after the server asked it to go', () => {
    /**
     * `ws` drops without a word what is written to a socket that is closing. A message the
     * client calls sent must have left, so the refusal is the client's, and the person is told.
     */
    it('refuses a message while it answers the closing frame of the server', async () => {
        const server = await startClosingWsServer();
        const watched = watchWsClient(server.url);

        try {
            watched.client.open();
            await watched.opened;
            await waitFor(() => {
                expect(server.answered()).toBe(true);
            });

            expect(() => {
                watched.client.send('too late');
            }).toThrow(WsClientError);
        } finally {
            watched.client.dispose();
            await server.close();
        }
    });
});
