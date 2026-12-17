import { afterEach, describe, expect, it, vi } from 'vitest';

import type { EngineTransport } from '../../src/client/socketio-dial.js';
import { startSilentServer, startTunnelProxy, TLS } from '../support/network-servers.js';
import { socketIoDialBench, transportsOf } from '../support/socketio-dial-bench.js';
import { startSocketIoV2Server } from '../support/socketio-v2-server.js';

const bench = socketIoDialBench();

const WEBSOCKET = { version: 'v2', engineTransport: 'websocket-only' } as const;

afterEach(bench.clear);

/** The client of v2 takes the `WebSocket` of the process unless told otherwise (socketio-dial). */
describe('a Socket.IO v2 websocket', () => {
    /** A v2 server reads its auth in the query, where the address may name the same entry. */
    it('carries the auth after the query of the address, a name both give twice', async () => {
        const server = await bench.started(startSocketIoV2Server());

        await bench.joined(`${server.url}?a=1&token=mine`, {
            ...WEBSOCKET,
            auth: { token: 'abc' },
        });

        const [request = ''] = server.requests();

        expect(request).toContain('/socket.io/?a=1&token=mine&');
        expect(new URL(request, 'http://v2').searchParams.getAll('token')).toEqual(['mine', 'abc']);
    });

    it('carries the headers of the connection', async () => {
        const server = await bench.started(startSocketIoV2Server());

        await bench.joined(server.url, {
            ...WEBSOCKET,
            headers: { Authorization: 'Bearer abc' },
        });

        expect(server.lastHeaders()?.['authorization']).toBe('Bearer abc');
    });

    it('tunnels through the proxy it names', async () => {
        const server = await bench.started(startSocketIoV2Server());
        const proxy = await bench.started(startTunnelProxy());

        await bench.joined(server.url, { ...WEBSOCKET, proxy: { url: proxy.url } });

        expect(proxy.targets).toEqual([new URL(server.url).host]);
    });

    it('lets go of the tunnel of an attempt aborted before the proxy answered', async () => {
        const silent = await bench.started(startSilentServer());
        const socket = bench.dialled('http://127.0.0.1:1?a=1', {
            ...WEBSOCKET,
            proxy: { url: `http://127.0.0.1:${String(silent.port)}` },
        });

        await vi.waitFor(() => {
            expect(silent.reached()).toBe(1);
        });

        socket.abort();

        await vi.waitFor(
            async () => {
                expect(await silent.held()).toBe(0);
            },
            { timeout: 1_000 },
        );
    });

    it('trusts the authority it is given', async () => {
        const server = await bench.started(startSocketIoV2Server({ secure: true }));

        await bench.joined(server.url, { ...WEBSOCKET, tls: { ca: TLS.cert } });

        expect(server.requests()).toHaveLength(1);
    });

    it('takes a certificate it was told not to check', async () => {
        const server = await bench.started(startSocketIoV2Server({ secure: true }));

        await bench.joined(server.url, { ...WEBSOCKET, verifyCertificate: false });

        expect(server.requests()).toHaveLength(1);
    });

    it('refuses a certificate nobody vouches for', async () => {
        const server = await bench.started(startSocketIoV2Server({ secure: true }));
        const failed = vi.fn();

        bench.dialled(server.url, WEBSOCKET).on('connect_error', failed);

        await vi.waitFor(() => {
            expect(failed).toHaveBeenCalled();
        });

        expect(server.requests()).toEqual([]);
    });
});

/** The app dials http(s); the package takes the websocket names of the same two schemes. */
describe('an address written as wss', () => {
    it.each<[EngineTransport, string[]]>([
        ['polling-only', ['polling']],
        ['websocket-only', ['websocket']],
        ['polling-then-upgrade', ['polling', 'websocket']],
    ])('is dialled with TLS, %s', async (engineTransport, transports) => {
        const server = await bench.started(startSocketIoV2Server({ secure: true }));

        await bench.joined(`${server.url.replace('https:', 'wss:')}?a=1`, {
            version: 'v2',
            tls: { ca: TLS.cert },
            engineTransport,
        });

        await vi.waitFor(() => {
            expect(transportsOf(server.requests())).toEqual(transports);
        });
    });
});
