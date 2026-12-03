import { createServer, type IncomingMessage } from 'node:http';

import { WebSocketServer, type WebSocket } from 'ws';

import { closer, listening } from './network-servers.js';

export type SocketIoV2Server = {
    url: string;
    /** The query the last client dialled with: where a v2 server reads its auth. */
    lastQuery: () => Record<string, unknown> | undefined;
    close: () => Promise<void>;
};

/**
 * What a v2 server says first over a websocket: Engine.IO 3 opens the session, with nothing to
 * upgrade to, and Socket.IO 2 admits the client to the default namespace without being asked.
 */
const GREETING = [
    `0${JSON.stringify({ sid: 'v2', upgrades: [], pingInterval: 25_000, pingTimeout: 60_000 })}`,
    '40',
];

/** An event of the default namespace: `4` of Engine.IO, `2` of Socket.IO, an ack id, the data. */
const EVENT = /^42(?<ack>\d*)(?<data>\[[\s\S]*\])$/u;

const NUMBERED = new Map([['numbered', [7]]]);

/** Each frame of the v2 protocol the suite needs, answered the way a v2 server answers it. */
function answer(socket: WebSocket, frame: string): void {
    const { ack, data } = EVENT.exec(frame)?.groups ?? {};

    // Engine.IO 3 leaves the ping to the client, and the server answers it, probe included.
    if (frame.startsWith('2')) {
        socket.send(`3${frame.slice(1)}`);

        return;
    }

    if (ack === undefined || data === undefined) {
        return;
    }

    const [event, ...args] = JSON.parse(data) as unknown[];

    if (ack !== '') {
        socket.send(`43${ack}${JSON.stringify(args)}`);

        return;
    }

    if (typeof event !== 'string') {
        return;
    }

    // `numbered` is first answered under a number, a name v2 never forbade.
    for (const name of NUMBERED.get(event) ?? []) {
        socket.send(`42${JSON.stringify([name, ...args])}`);
    }

    socket.send(`42${JSON.stringify([event, ...args])}`);
}

/**
 * A Socket.IO v2 server, the protocol before v3, written for the suite: the last release of v2
 * pulls packages with advisories nobody will fix. It speaks the websocket transport only. Every
 * named event comes back to its sender, and one that asks for an answer is answered through its
 * ack instead.
 */
export async function startSocketIoV2Server(): Promise<SocketIoV2Server> {
    const http = createServer();
    const sockets = new WebSocketServer({ server: http, path: '/socket.io/' });
    const close = closer(http);
    let query: Record<string, unknown> | undefined;

    sockets.on('connection', (socket: WebSocket, request: IncomingMessage) => {
        query = Object.fromEntries(new URL(request.url ?? '/', 'http://v2').searchParams);
        socket.on('message', (data: Buffer, isBinary: boolean) => {
            if (!isBinary) {
                answer(socket, data.toString());
            }
        });

        for (const frame of GREETING) {
            socket.send(frame);
        }
    });

    const port = await listening(http);

    return {
        url: `http://127.0.0.1:${String(port)}`,
        lastQuery: () => query,
        close: async () => {
            sockets.close();
            await close();
        },
    };
}
