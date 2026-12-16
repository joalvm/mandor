import { expect, vi } from 'vitest';

import {
    dialSocketIo,
    type DialedSocket,
    type SocketIoDialOptions,
} from '../../src/client/socketio-dial.js';
import type { Closable } from './network-servers.js';

/** The transports the requests of a server arrived by, in the order it first saw each. */
export function transportsOf(requests: string[]): string[] {
    const names = requests.map(
        (request) => new URL(request, 'http://server').searchParams.get('transport') ?? '',
    );

    return [...new Set(names)];
}

/** The servers a test starts and the sockets it dials, all closed together at its end. */
export function socketIoDialBench() {
    const opened: Closable[] = [];
    const sockets: DialedSocket[] = [];

    function dialled(uri: string, options: SocketIoDialOptions): DialedSocket {
        const socket = dialSocketIo(uri, options);

        sockets.push(socket);
        socket.connect();

        return socket;
    }

    return {
        dialled,
        /** The socket once its server let it in. */
        joined: async (uri: string, options: SocketIoDialOptions): Promise<void> => {
            const connected = vi.fn();

            dialled(uri, options).on('connect', connected);
            await vi.waitFor(() => {
                expect(connected).toHaveBeenCalledOnce();
            });
        },
        started: async <Server extends Closable>(server: Promise<Server>): Promise<Server> => {
            const value = await server;

            opened.push(value);

            return value;
        },
        clear: async (): Promise<void> => {
            for (const socket of sockets.splice(0)) {
                socket.disconnect();
            }

            await Promise.all(opened.splice(0).map((server) => server.close()));
        },
    };
}
