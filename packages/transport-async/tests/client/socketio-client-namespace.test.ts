import { afterEach, describe, expect, it } from 'vitest';

import type { SocketIoClientOptions } from '../../src/client/socketio-client.js';
import { openedSocketIoClient, watchSocketIoClient } from '../support/socketio-client-watch.js';
import { startSocketIoServer } from '../support/socketio-server.js';
import { startSocketIoV2Server } from '../support/socketio-v2-server.js';

/** What is typed, the namespace of the settings, the one joined and the query that must arrive. */
const ADDRESSES = [
    { typed: '/?a=1', namespace: '/chat', joined: '/chat', written: 'a=1' },
    { typed: '?a=1', namespace: '/chat', joined: '/chat', written: 'a=1' },
    { typed: '/chat?a=1', namespace: '/chat', joined: '/chat', written: 'a=1' },
    { typed: '/chat/?a=1', namespace: '/chat', joined: '/chat', written: 'a=1' },
    { typed: '/chat/', namespace: '/chat', joined: '/chat', written: '' },
    { typed: '', namespace: '/chat', joined: '/chat', written: '' },
    { typed: '/?to=/chat', namespace: '/chat', joined: '/chat', written: 'to=/chat' },
    { typed: '/chat?a=1', namespace: undefined, joined: '/chat', written: 'a=1' },
    { typed: '/?a=1', namespace: '/', joined: '/', written: 'a=1' },
];

/** A running server, seen from a test: where it listens and what it was asked. */
type Served = {
    url: string;
    joined: () => string | undefined;
    requests: () => string[];
    close: () => Promise<void>;
};

async function servedV4(): Promise<Served> {
    const server = await startSocketIoServer();

    return { ...server, joined: () => server.lastHandshake()?.namespace };
}

async function servedV2(): Promise<Served> {
    const server = await startSocketIoV2Server();

    return { ...server, joined: server.lastNamespace };
}

/** The v2 fake admits a namespace over its websocket only, which is all the address needs. */
const DIALS = [
    { version: 'v4', engineTransport: 'polling-only', serve: servedV4 },
    { version: 'v4', engineTransport: 'websocket-only', serve: servedV4 },
    { version: 'v4', engineTransport: 'polling-then-upgrade', serve: servedV4 },
    { version: 'v2', engineTransport: 'websocket-only', serve: servedV2 },
] as const;

describe.each(DIALS)(
    'the namespace and the query of a Socket.IO $version address, $engineTransport',
    ({ version, engineTransport, serve }) => {
        let server: Served | undefined;
        let dispose: (() => void) | undefined;

        afterEach(async () => {
            dispose?.();
            await server?.close();
            dispose = undefined;
            server = undefined;
        });

        it.each(ADDRESSES)(
            'joins $joined for "$typed" with namespace $namespace',
            async ({ typed, namespace, joined, written }) => {
                const options: SocketIoClientOptions = { version, engineTransport, namespace };

                server = await serve();

                const watched = watchSocketIoClient(`${server.url}${typed}`, options);

                dispose = () => {
                    watched.client.dispose();
                };

                await openedSocketIoClient(watched);

                expect(server.joined()).toBe(joined);
                expect(server.requests()[0]).toContain(
                    written === '' ? '/socket.io/?EIO=' : `/socket.io/?${written}&`,
                );
            },
        );
    },
);
