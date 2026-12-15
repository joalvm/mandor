import { afterEach, describe, expect, it } from 'vitest';

import type { SocketIoClient } from '../../src/client/socketio-client.js';
import {
    startBrokenUpgradeServer,
    type BrokenUpgradeServer,
} from '../support/broken-upgrade-server.js';
import { openedSocketIoClient, watchSocketIoClient } from '../support/socketio-client-watch.js';
import { waitFor } from '../support/wait-for.js';

let client: SocketIoClient | undefined;
let server: BrokenUpgradeServer | undefined;

afterEach(async () => {
    client?.dispose();
    await server?.close();
    client = undefined;
    server = undefined;
});

/** dropStalledUpgrade: what becomes of a connection whose move to a websocket breaks. */
describe('a Socket.IO connection whose websocket breaks while it moves to it', () => {
    /** The engine stopped polling for the move and never polls again; its heartbeat takes 45 s. */
    it.each(['v4', 'v2'] as const)(
        'ends at once when the server had accepted the move, dialled as %s',
        async (version) => {
            server = await startBrokenUpgradeServer({ breaks: 'accepted', joins: true });

            const { client: opened, seen } = await openedSocketIoClient(
                watchSocketIoClient(server.url, { version }),
            );

            client = opened;
            server.letMove();

            await waitFor(() => {
                expect(seen.closed).toEqual([{ code: 1006, reason: 'transport error' }]);
            });

            expect(server.broken()).toBe(1);
            expect(seen.states).toEqual(['connecting', 'open', 'closed']);
            expect(seen.errors).toEqual([]);
        },
    );

    /** Two endings of one attempt would be retried twice. */
    it('ends once, as an attempt that failed, when the server had not let it in yet', async () => {
        server = await startBrokenUpgradeServer({ breaks: 'accepted', joins: false });
        server.letMove();

        const watched = watchSocketIoClient(server.url);

        client = watched.client;
        client.open();

        await waitFor(() => {
            expect(watched.seen.closed).toEqual([{ code: 1006, reason: '' }]);
        });

        expect(watched.seen.states).toEqual(['connecting', 'error', 'closed']);
        expect(watched.seen.errors).toHaveLength(1);
    });

    it('goes on by polling when the websocket never got that far', async () => {
        server = await startBrokenUpgradeServer({ breaks: 'dialled', joins: true });
        server.letMove();

        const { client: opened, seen } = await openedSocketIoClient(
            watchSocketIoClient(server.url),
        );

        client = opened;

        await waitFor(() => {
            expect(server?.broken()).toBe(1);
        });

        client.send('still here', { event: 'order' });

        await waitFor(() => {
            expect(seen.messages.map(({ data, event }) => ({ data, event }))).toEqual([
                { data: 'still here', event: 'order' },
            ]);
        });

        expect(client.state).toBe('open');
        expect(seen.closed).toEqual([]);
    });
});
