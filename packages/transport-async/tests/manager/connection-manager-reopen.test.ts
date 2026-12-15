import { once } from 'node:events';
import type { AddressInfo } from 'node:net';

import { afterEach, describe, expect, it } from 'vitest';
import { WebSocketServer, type WebSocket } from 'ws';

import { startSocketIoServer, type SocketIoServer } from '../support/socketio-server.js';
import { watchManager } from '../support/manager-watch.js';
import { waitFor } from '../support/wait-for.js';

const NO_RECONNECT = { baseMs: 5, ceilingMs: 10, maxAttempts: 0, spread: 0 };

/** A server that keeps its sockets at hand, so a test can stall one of them. */
async function startHeldServer(): Promise<{
    url: string;
    sockets: WebSocket[];
    close: () => void;
}> {
    const server = new WebSocketServer({ host: '127.0.0.1', port: 0 });
    const sockets: WebSocket[] = [];

    server.on('connection', (socket) => {
        sockets.push(socket);
    });
    await once(server, 'listening');

    const { port } = server.address() as AddressInfo;

    return {
        url: `ws://127.0.0.1:${String(port)}`,
        sockets,
        close: () => {
            for (const socket of sockets) {
                socket.terminate();
            }

            server.close();
        },
    };
}

/** The first socket the server took, once it took it. */
async function firstSocket(sockets: WebSocket[]): Promise<WebSocket> {
    await waitFor(() => {
        expect(sockets).toHaveLength(1);
    });

    const [first] = sockets;

    if (first === undefined) {
        throw new Error('the server holds no socket');
    }

    return first;
}

/**
 * A connection opened again under the name of one that is still going away: whatever the old
 * socket says from then on is not about the new one, which the window reads under the same id.
 */
describe('a connection opened again under the same name', () => {
    let close: (() => void) | undefined;
    let socketio: SocketIoServer | undefined;

    afterEach(async () => {
        close?.();
        close = undefined;
        await socketio?.close();
        socketio = undefined;
    });

    it('hears nothing more from a socket the person closed, once a new one took its name', async () => {
        const server = await startHeldServer();
        const watched = watchManager({ batchSize: 1, reconnect: NO_RECONNECT });
        const open = { connectionId: 'gateway', transport: 'websocket', url: server.url } as const;

        close = server.close;
        await watched.manager.open(open);

        const old = await firstSocket(server.sockets);

        // The server stops reading: the close handshake of the first socket hangs halfway.
        old.pause();
        await watched.manager.close({ connectionId: 'gateway' });
        await watched.manager.open(open);

        const reopened = watched.states.length;
        const finished = once(old, 'close');

        old.send('stale');
        old.resume();
        await finished;

        expect(watched.records.map((record) => record.data)).not.toContain('stale');
        expect(watched.states.slice(reopened).map((push) => push.state)).not.toContain('closed');
        expect(watched.states.at(-1)?.state).toBe('open');
        watched.manager.disposeAll();
    });

    it('drops the waits of the socket it replaced, so none runs out on the new one', async () => {
        socketio = await startSocketIoServer();
        socketio.ignore('silent:event');
        const watched = watchManager({ reconnect: NO_RECONNECT });
        const open = { connectionId: 'gateway', transport: 'socketio', url: socketio.url } as const;
        const silent = { connectionId: 'gateway', data: 'hola', event: 'silent:event' };

        await watched.manager.open(open);
        await watched.manager.send({ ...silent, expectAck: { timeoutMs: 50 } });
        await watched.manager.open(open);
        // A later, longer wait of the new socket: once it runs out, the first one would have.
        await watched.manager.send({ ...silent, expectAck: { timeoutMs: 400 } });
        await waitFor(() => {
            expect(watched.records.some((record) => (record.elapsedMs ?? 0) >= 300)).toBe(true);
        });

        expect(watched.records.filter((record) => record.timedOut === true)).toHaveLength(1);
        watched.manager.disposeAll();
    });
});
