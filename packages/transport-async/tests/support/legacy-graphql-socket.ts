import type { WebSocket } from 'ws';

import { frameOf } from './graphql-frame.js';

/** What a server of the old protocol does with each frame a client sends, by its type. */
const ANSWERS: Record<string, (socket: WebSocket, id: string) => void> = {
    connection_init: (socket) => {
        socket.send('{"type":"connection_ack"}');
        socket.send('{"type":"ka"}');
    },
    start: (socket, id) => {
        socket.send(JSON.stringify({ type: 'data', id, payload: { data: { n: 1 } } }));
        socket.send(JSON.stringify({ type: 'data', id, payload: { data: { n: 2 } } }));
        socket.send(JSON.stringify({ type: 'complete', id }));
    },
    connection_terminate: (socket) => {
        socket.close(1000);
    },
};

/** Makes a socket speak `subscriptions-transport-ws`: the protocol no library serves any more. */
export function speakLegacy(socket: WebSocket): void {
    socket.on('message', (data: Buffer) => {
        const frame = frameOf(data.toString('utf8'));

        ANSWERS[frame.type]?.(socket, frame.id);
    });
}
