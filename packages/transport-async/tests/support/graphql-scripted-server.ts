import { WebSocketServer, type WebSocket } from 'ws';

export type ScriptedServer = {
    readonly url: string;
    /** The text frames the clients sent, in the order they arrived. */
    received(): string[];
    /** The sockets still connected. */
    clients(): Set<WebSocket>;
    close(): Promise<void>;
};

/**
 * A server that says exactly what the test tells it to, in the subprotocol the test names: for
 * the protocol that is no longer in any library, and for the frames a real server never writes —
 * a greeting left unanswered, an acknowledgement twice, a frame that is not a frame.
 */
export async function startScriptedServer(
    protocol: string,
    onConnection: (socket: WebSocket) => void,
): Promise<ScriptedServer> {
    const sockets = new WebSocketServer({
        host: '127.0.0.1',
        port: 0,
        handleProtocols: (offered) => (offered.has(protocol) ? protocol : false),
    });
    const received: string[] = [];

    sockets.on('connection', (socket) => {
        socket.on('message', (data: Buffer) => {
            received.push(data.toString('utf8'));
        });
        onConnection(socket);
    });

    await new Promise<void>((resolve) => {
        sockets.on('listening', resolve);
    });

    const address = sockets.address();

    if (address === null || typeof address === 'string') {
        throw new Error('the test server listens on a port');
    }

    return {
        url: `ws://127.0.0.1:${String(address.port)}`,
        received: () => received,
        clients: () => sockets.clients,
        close: async () => {
            for (const client of sockets.clients) {
                client.terminate();
            }

            await new Promise<void>((resolve) => {
                sockets.close(() => {
                    resolve();
                });
            });
        },
    };
}

/** A server that acknowledges the greeting and then says nothing about any operation. */
export async function startAckOnlyServer(): Promise<ScriptedServer> {
    return startScriptedServer('graphql-transport-ws', (socket) => {
        socket.on('message', (data: Buffer) => {
            if (data.toString('utf8').includes('connection_init')) {
                socket.send('{"type":"connection_ack"}');
            }
        });
    });
}
