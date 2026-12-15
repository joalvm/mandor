import { startEchoServer } from './echo-server.js';
import { startGraphqlServer } from './graphql-server.js';
import type { ManagerWatch } from './manager-watch.js';
import { startSocketIoServer } from './socketio-server.js';
import { waitFor } from './wait-for.js';

export const CHAOS_ID = 'chaos';

/** Short waits and no end to the tries: a hundred is more than any run of cuts can spend. */
export const CHAOS_RECONNECT = { baseMs: 1, ceilingMs: 5, maxAttempts: 100, spread: 0 };

/** What a run of cuts asks of a server, whatever it speaks. */
export type ChaosPeer = {
    readonly url: string;
    /** Ends every socket the server holds, the way a restarting server does. */
    cut(): void;
    /** What the client sent, one entry per emission, in the order the server received it. */
    heard(): string[];
    /** The sockets nobody has ended yet, the most there were at once, and how many were accepted. */
    live(): number;
    peakLive(): number;
    accepted(): number;
    close(): Promise<void>;
};

export type ChaosWire = {
    name: 'websocket' | 'socketio' | 'graphql';
    seed: number;
    /**
     * Whether a cut the server made can swallow what the client wrote meanwhile. Socket.IO's
     * server drops what reaches a connection it already began to close; a WebSocket server reads
     * until the client answers the close, so nothing the client wrote is lost.
     */
    lossy: boolean;
    /** The operation a connection keeps asking for after each cut, if the transport has one. */
    resumed: string | undefined;
    start(): Promise<ChaosPeer>;
    open(watch: ManagerWatch, peer: ChaosPeer): Promise<void>;
    send(watch: ManagerWatch, id: string): Promise<unknown>;
};

async function startWebSocket(): Promise<ChaosPeer> {
    const server = await startEchoServer();

    return {
        url: server.url,
        cut: () => {
            server.closeClients(1012);
        },
        heard: () => server.received(),
        live: () => server.live(),
        peakLive: () => server.peakLive(),
        accepted: () => server.accepted(),
        close: () => server.close(),
    };
}

async function startSocketIo(): Promise<ChaosPeer> {
    const server = await startSocketIoServer();

    return {
        url: server.url,
        cut: () => {
            server.cutClients();
        },
        heard: () => server.received(),
        live: () => server.live(),
        peakLive: () => server.peakLive(),
        accepted: () => server.accepted(),
        close: () => server.close(),
    };
}

async function startGraphql(): Promise<ChaosPeer> {
    const server = await startGraphqlServer();

    return {
        url: server.url,
        cut: () => {
            server.closeClients(1012, 'restart');
        },
        heard: () => server.operations(),
        live: () => server.live(),
        peakLive: () => server.peakLive(),
        accepted: () => server.accepted(),
        close: () => server.close(),
    };
}

function openPlain(transport: 'websocket' | 'socketio') {
    return (watch: ManagerWatch, peer: ChaosPeer): Promise<void> =>
        watch.manager.open({ connectionId: CHAOS_ID, transport, url: peer.url });
}

async function openGraphql(watch: ManagerWatch, peer: ChaosPeer): Promise<void> {
    await watch.manager.open({ connectionId: CHAOS_ID, transport: 'graphql', url: peer.url });
    await watch.manager.startOperation({
        connectionId: CHAOS_ID,
        operationId: 'sub',
        payload: { query: 'subscription { ticks }' },
        resume: true,
    });
    await waitFor(() => {
        if (!peer.heard().includes('sub')) {
            throw new Error('the server has not heard the subscription yet');
        }
    });
}

export const CHAOS_WIRES: readonly ChaosWire[] = [
    {
        name: 'websocket',
        seed: 20_260_101,
        lossy: false,
        resumed: undefined,
        start: startWebSocket,
        open: openPlain('websocket'),
        send: (watch, id) => watch.manager.send({ connectionId: CHAOS_ID, data: id }),
    },
    {
        name: 'socketio',
        seed: 20_260_102,
        lossy: true,
        resumed: undefined,
        start: startSocketIo,
        open: openPlain('socketio'),
        send: (watch, id) =>
            watch.manager.send({ connectionId: CHAOS_ID, data: id, event: 'order' }),
    },
    {
        name: 'graphql',
        seed: 20_260_103,
        lossy: false,
        resumed: 'sub',
        start: startGraphql,
        open: openGraphql,
        send: (watch, id) =>
            watch.manager.startOperation({
                connectionId: CHAOS_ID,
                operationId: id,
                payload: { query: '{ hello }' },
            }),
    },
];
