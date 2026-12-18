import { afterEach, describe, expect, it } from 'vitest';

import type { AsyncClientEvents } from '../../src/client/async-client.js';
import { startSocketIoServer, type SocketIoServer } from '../support/socketio-server.js';
import { waitFor } from '../support/wait-for.js';
import { watchSocketIoClient } from '../support/socketio-client-watch.js';

describe('the ack reply of a Socket.IO client', () => {
    let server: SocketIoServer | undefined;

    afterEach(async () => {
        await server?.close();
        server = undefined;
    });

    const clientOf = (events: Partial<AsyncClientEvents>) =>
        watchSocketIoClient(server?.url ?? 'http://127.0.0.1:1', {}, events).client;

    it('reports an ack reply that arrives with no payload as an empty one, linked to its emission', async () => {
        server = await startSocketIoServer();
        const seen: unknown[] = [];
        const client = clientOf({
            onMessage: (message) => {
                seen.push(message);
            },
        });

        client.open();

        await waitFor(() => {
            expect(client.state).toBe('open');
        });

        // Socket.IO never reorders a single socket's packets: the answer of the second emission
        // lands after the first one's, so both are there when the list has two.
        server.ackEmpty('quiet:ack');
        client.send('hola', { event: 'quiet:ack', ack: { id: 'ack-1', timeoutMs: 5_000 } });
        client.send('hola', { event: 'loud:ack', ack: { id: 'ack-2', timeoutMs: 5_000 } });

        await waitFor(() => {
            expect(seen).toHaveLength(2);
        });
        expect(seen).toEqual([
            { kind: 'text', data: '', event: 'quiet:ack', replyTo: 'ack-1', args: 0 },
            { kind: 'text', data: 'hola', event: 'loud:ack', replyTo: 'ack-2' },
        ]);

        client.dispose();
    });

    it('tags an ack reply that carries a payload with the id it answers', async () => {
        server = await startSocketIoServer();
        const seen: unknown[] = [];
        const client = clientOf({
            onMessage: (message) => {
                seen.push(message);
            },
        });

        client.open();

        await waitFor(() => {
            expect(client.state).toBe('open');
        });

        client.send('hola', { event: 'loud:ack', ack: { id: 'ack-1', timeoutMs: 5_000 } });

        await waitFor(() => {
            expect(seen).toHaveLength(1);
        });
        expect(seen[0]).toEqual({
            kind: 'text',
            data: 'hola',
            event: 'loud:ack',
            replyTo: 'ack-1',
        });

        client.dispose();
    });
});
