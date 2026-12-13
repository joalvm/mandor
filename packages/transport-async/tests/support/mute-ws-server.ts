import { createHash } from 'node:crypto';
import { createServer } from 'node:http';

import { closer, listening, type Closable } from './network-servers.js';

/** The suffix RFC 6455 hashes with the key of the client to accept its handshake. */
const ACCEPT_SUFFIX = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

/**
 * A WebSocket server that opens the line and then hears nothing: a closing frame gets no answer,
 * as on a link that died after it opened.
 */
export async function startMuteWsServer(): Promise<Closable & { url: string }> {
    const server = createServer();

    server.on('upgrade', (request, socket) => {
        const key = String(request.headers['sec-websocket-key']);
        const accept = createHash('sha1').update(`${key}${ACCEPT_SUFFIX}`).digest('base64');

        socket.write(
            [
                'HTTP/1.1 101 Switching Protocols',
                'Upgrade: websocket',
                'Connection: Upgrade',
                `Sec-WebSocket-Accept: ${accept}`,
                '',
                '',
            ].join('\r\n'),
        );
        socket.resume();
    });

    const close = closer(server);
    const port = await listening(server);

    return { url: `ws://127.0.0.1:${String(port)}`, close };
}
