import { createServer } from 'node:http';

import { closer, listening, type Closable } from './network-servers.js';
import { acceptUpgrade } from './mute-ws-server.js';

/** A closing frame, RFC 6455: final, opcode 8, two bytes of payload, the code 1012 (service restart). */
const CLOSING_FRAME = Buffer.from([0x88, 0x02, 0x03, 0xf4]);

/**
 * A WebSocket server that opens the line and at once tells the client to go, with a closing frame,
 * and then holds the line open: the client answers the frame and waits for a hang up that does
 * not come. `answered` is true once the answer reached the server, which is when the socket of
 * the client has already moved on to closing.
 */
export async function startClosingWsServer(): Promise<
    Closable & { url: string; answered: () => boolean }
> {
    const server = createServer();
    let answered = false;

    server.on('upgrade', (request, socket) => {
        acceptUpgrade(request, socket);
        socket.write(CLOSING_FRAME);
        socket.on('data', () => {
            answered = true;
        });
    });

    const close = closer(server);
    const port = await listening(server);

    return { url: `ws://127.0.0.1:${String(port)}`, close, answered: () => answered };
}
