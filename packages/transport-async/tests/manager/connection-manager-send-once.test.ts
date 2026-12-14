import { afterEach, describe, expect, it } from 'vitest';

import { WsClientError } from '../../src/client/ws-client-error.js';
import { startEchoServer } from '../support/echo-server.js';
import { FAST_RECONNECT } from '../support/graphql-manager.js';
import { watchManager, type ManagerWatch } from '../support/manager-watch.js';
import { startSocketIoServer } from '../support/socketio-server.js';
import { waitFor } from '../support/wait-for.js';

/** What both servers have in common: an address, and a way to go away. */
type Peer = { readonly url: string; close(): Promise<void> };

/**
 * How a transport is dialed and spoken to. Both servers echo what they receive, so what the
 * server received is what came back: a frame written twice would be heard twice.
 */
type Wire = {
    name: string;
    transport: 'websocket' | 'socketio';
    start: (port?: number) => Promise<Peer>;
    /** Socket.IO names the event an emission goes out under; a WebSocket frame names nothing. */
    event: string | undefined;
};

const WIRES: readonly Wire[] = [
    { name: 'a WebSocket', transport: 'websocket', start: startEchoServer, event: undefined },
    { name: 'Socket.IO', transport: 'socketio', start: startSocketIoServer, event: 'order' },
];

let peer: Peer | undefined;
let watched: ManagerWatch | undefined;

afterEach(async () => {
    watched?.manager.disposeAll();
    await peer?.close();
    peer = undefined;
    watched = undefined;
});

async function connect(wire: Wire): Promise<{ watch: ManagerWatch; port: number }> {
    const started = await wire.start();
    const watch = watchManager({ reconnect: FAST_RECONNECT });

    peer = started;
    watched = watch;
    await watch.manager.open({
        connectionId: 'gateway',
        transport: wire.transport,
        url: started.url,
    });

    return { watch, port: Number(new URL(started.url).port) };
}

function emit(wire: Wire, watch: ManagerWatch, data: string): Promise<void> {
    return watch.manager.send({ connectionId: 'gateway', data, event: wire.event });
}

/** How many times the server heard the frame: it echoes each one it receives. */
function heard(watch: ManagerWatch, data: string): number {
    return watch.records.filter((record) => record.direction === 'in' && record.data === data)
        .length;
}

function opens(watch: ManagerWatch): number {
    return watch.states.filter((push) => push.state === 'open').length;
}

/** The server goes away, and a new one takes its place on the same address. */
async function restart(wire: Wire, port: number, watch: ManagerWatch): Promise<void> {
    await peer?.close();
    await waitFor(() => {
        expect(watch.states.some((push) => push.state === 'reconnecting')).toBe(true);
    });
    peer = await wire.start(port);
    await waitFor(() => {
        expect(opens(watch)).toBe(2);
    });
}

/**
 * Waits until what the new socket was given before it has been heard: a frame sent behind it is
 * echoed after it, so with the marker back, a frame written again would be back too.
 */
async function behindMarker(wire: Wire, watch: ManagerWatch): Promise<void> {
    await emit(wire, watch, 'marker');
    await waitFor(() => {
        expect(heard(watch, 'marker')).toBe(1);
    });
}

/** Whatever a transport does for a person, it never writes a frame the person sent twice. */
describe.each(WIRES)('what $name carries across a reconnection', (wire) => {
    it('does not write again a frame the server already heard', async () => {
        const { watch, port } = await connect(wire);

        await emit(wire, watch, 'order-1');
        await waitFor(() => {
            expect(heard(watch, 'order-1')).toBe(1);
        });
        await restart(wire, port, watch);
        await behindMarker(wire, watch);

        expect(heard(watch, 'order-1')).toBe(1);
    });

    /** The server went away right behind the write: it may have heard it or not, but never twice. */
    it('writes a frame sent right before the cut at most once', async () => {
        const { watch, port } = await connect(wire);

        await emit(wire, watch, 'order-2');
        await restart(wire, port, watch);
        await behindMarker(wire, watch);

        expect(heard(watch, 'order-2')).toBeLessThanOrEqual(1);
    });

    /** There is no queue: what could not leave is the person's to send again, once the socket is back. */
    it('refuses a frame while the socket is down and does not keep it for later', async () => {
        const { watch, port } = await connect(wire);

        await peer?.close();
        await waitFor(() => {
            expect(watch.states.some((push) => push.state === 'reconnecting')).toBe(true);
        });

        await expect(emit(wire, watch, 'order-3')).rejects.toBeInstanceOf(WsClientError);

        peer = await wire.start(port);
        await waitFor(() => {
            expect(opens(watch)).toBe(2);
        });
        await behindMarker(wire, watch);

        expect(heard(watch, 'order-3')).toBe(0);
    });
});
