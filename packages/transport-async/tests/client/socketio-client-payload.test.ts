import { afterEach, describe, expect, it } from 'vitest';

import type { AsyncClientEvents } from '../../src/client/async-client.js';
import type { SocketIoClientOptions } from '../../src/client/socketio-client.js';
import { socketFailureReasonOf } from '../../src/client/socket-failure-reason.js';
import { startSocketIoServer, type SocketIoServer } from '../support/socketio-server.js';
import { waitFor } from '../support/wait-for.js';
import { openedSocketIoClient, watchSocketIoClient } from '../support/socketio-client-watch.js';

describe('the payload and the dial options of a Socket.IO client', () => {
    let server: SocketIoServer | undefined;

    afterEach(async () => {
        await server?.close();
        server = undefined;
    });

    const clientOf = (events: Partial<AsyncClientEvents>, options: SocketIoClientOptions = {}) =>
        watchSocketIoClient(server?.url ?? 'http://127.0.0.1:1', options, events).client;

    it('carries the auth entries, the engine path and the engine transport it is given', async () => {
        server = await startSocketIoServer();
        const seen: string[] = [];
        const client = clientOf(
            {
                onState: (state) => {
                    seen.push(state);
                },
            },
            {
                auth: { token: 'secret' },
                enginePath: '/socket.io',
                engineTransport: 'polling-only',
                verifyCertificate: false,
            },
        );

        client.open();

        await waitFor(() => {
            expect(seen).toEqual(['connecting', 'open']);
        });

        client.dispose();
    });

    /** The same ceiling as a bare websocket: a frame past it closes the line, not the memory. */
    it('closes instead of taking an event past the maximum size, over a websocket', async () => {
        server = await startSocketIoServer();
        const watched = watchSocketIoClient(server.url, {
            engineTransport: 'websocket-only',
            maximumPayloadBytes: 512,
        });

        watched.client.open();
        await waitFor(() => {
            expect(watched.client.state).toBe('open');
        });

        server.broadcast('big', 'x'.repeat(4096));

        await waitFor(() => {
            expect(watched.seen.states.at(-1)).toBe('closed');
        });
        expect(watched.seen.messages).toEqual([]);
        watched.client.dispose();
    });

    /** `maxPayload` is a limit of the websocket library: polling has no frames, and ignored it. */
    it('ends the connection over polling too, with the cause of an event past the limit', async () => {
        server = await startSocketIoServer();
        const watched = watchSocketIoClient(server.url, {
            engineTransport: 'polling-only',
            maximumPayloadBytes: 1_024,
        });

        await openedSocketIoClient(watched);
        server.broadcast('big', 'x'.repeat(4_096));

        await waitFor(() => {
            expect(watched.seen.states.at(-1)).toBe('closed');
        });
        expect(watched.seen.messages).toEqual([]);
        expect(watched.seen.errors.map(socketFailureReasonOf)).toEqual(['too-large']);
        expect(watched.seen.closed).toEqual([{ code: 1006, reason: '' }]);
        watched.client.dispose();
    });

    it('ends the connection over a websocket with the same cause', async () => {
        server = await startSocketIoServer();
        const watched = watchSocketIoClient(server.url, {
            engineTransport: 'websocket-only',
            maximumPayloadBytes: 1_024,
        });

        await openedSocketIoClient(watched);
        server.broadcast('big', 'x'.repeat(4_096));

        await waitFor(() => {
            expect(watched.seen.states.at(-1)).toBe('closed');
        });
        expect(watched.seen.messages).toEqual([]);
        expect(watched.seen.errors.map(socketFailureReasonOf)).toEqual(['too-large']);
        watched.client.dispose();
    });

    /** The limit is per event, and an event of exactly the size it names is not past it. */
    it('lets an event of exactly the limit through, in a reply as well as on its own', async () => {
        server = await startSocketIoServer();
        const watched = watchSocketIoClient(server.url, {
            engineTransport: 'polling-only',
            maximumPayloadBytes: 1_024,
        });

        await openedSocketIoClient(watched);
        server.broadcast('edge', 'x'.repeat(1_024));
        watched.client.send('y'.repeat(1_024), {
            event: 'echo',
            ack: { id: 'ack-1', timeoutMs: 5_000 },
        });

        await waitFor(() => {
            expect(watched.seen.messages.map((message) => message.event).sort()).toEqual([
                'echo',
                'edge',
            ]);
        });
        expect(watched.seen.errors).toEqual([]);
        watched.client.dispose();
    });

    it('ends the connection when the answer to an emission is past the limit', async () => {
        server = await startSocketIoServer();
        const watched = watchSocketIoClient(server.url, {
            engineTransport: 'polling-only',
            maximumPayloadBytes: 1_024,
        });

        await openedSocketIoClient(watched);
        server.answer('long:answer', () => ['z'.repeat(2_048)]);
        watched.client.send('hola', {
            event: 'long:answer',
            ack: { id: 'ack-1', timeoutMs: 5_000 },
        });

        await waitFor(() => {
            expect(watched.seen.states.at(-1)).toBe('closed');
        });
        expect(watched.seen.messages).toEqual([]);
        expect(watched.seen.errors.map(socketFailureReasonOf)).toEqual(['too-large']);
        watched.client.dispose();
    });

    it('joins the root namespace when the connection carries none', async () => {
        server = await startSocketIoServer();
        const client = clientOf({}, { namespace: '/' });

        client.open();

        await waitFor(() => {
            expect(client.state).toBe('open');
        });

        client.dispose();
    });

    it('joins the namespace the connection names, riding the url it dials', async () => {
        server = await startSocketIoServer();
        const client = clientOf({}, { namespace: '/chat' });

        client.open();

        await waitFor(() => {
            expect(client.state).toBe('open');
        });

        client.dispose();
    });

    it('answers a close asked in idle with silence, and stays as it was', async () => {
        server = await startSocketIoServer();
        const client = clientOf({});

        client.close();

        expect(client.state).toBe('idle');
    });

    it('serializes a payload the protocol already parsed, or carries as bytes', async () => {
        server = await startSocketIoServer();
        const seen: { kind: string; data: unknown }[] = [];
        const client = clientOf({
            onMessage: (message) => {
                seen.push({ kind: message.kind, data: message.data });
            },
        });

        client.open();

        await waitFor(() => {
            expect(client.state).toBe('open');
        });

        server.broadcast('json', { hello: 'world' });
        server.broadcast('bytes', new Uint8Array([1, 2, 3]));

        await waitFor(() => {
            expect(seen).toHaveLength(2);
        });
        expect(seen[0]).toEqual({ kind: 'text', data: '{"hello":"world"}' });
        expect(seen[1]?.kind).toBe('binary');

        client.dispose();
    });

    /** What every Socket.IO client sends for a JSON value: the value, not the text that spells it. */
    it.each([
        ['an object', '{"id":1}', { id: 1 }],
        ['a list', '[1,"two",null]', [1, 'two', null]],
        ['a number', '42', 42],
        ['null', 'null', null],
    ])('a json payload leaves as the value it means: %s', async (_name, text, value) => {
        server = await startSocketIoServer();
        const { client } = await openedSocketIoClient(watchSocketIoClient(server.url));

        client.send(text, { event: 'order', json: true });

        await waitFor(() => {
            expect(server?.receivedArgs()).toHaveLength(1);
        });
        expect(server.receivedArgs()).toEqual([[value]]);
        client.dispose();
    });

    it('sends a json payload that waits for an answer as the value it means too', async () => {
        server = await startSocketIoServer();
        const watched = await openedSocketIoClient(watchSocketIoClient(server.url));

        watched.client.send('{"id":1}', {
            event: 'order',
            json: true,
            ack: { id: 'ack-1', timeoutMs: 5_000 },
        });

        await waitFor(() => {
            expect(watched.seen.messages).toHaveLength(1);
        });
        expect(server.receivedArgs()).toEqual([[{ id: 1 }]]);
        expect(watched.seen.messages[0]).toMatchObject({ data: '{"id":1}', replyTo: 'ack-1' });
        watched.client.dispose();
    });

    /** Nothing blocks the person: text that is not JSON leaves as the text it is. */
    it('sends a json payload that is not JSON as the text it is', async () => {
        server = await startSocketIoServer();
        const { client } = await openedSocketIoClient(watchSocketIoClient(server.url));

        client.send('{"id":', { event: 'order', json: true });

        await waitFor(() => {
            expect(server?.receivedArgs()).toHaveLength(1);
        });
        expect(server.receivedArgs()).toEqual([['{"id":']]);
        client.dispose();
    });

    /** A text payload declares nothing: what happens to spell JSON stays a string. */
    it('sends a text payload that spells JSON as the text it is', async () => {
        server = await startSocketIoServer();
        const { client } = await openedSocketIoClient(watchSocketIoClient(server.url));

        client.send('{"id":1}', { event: 'order' });

        await waitFor(() => {
            expect(server?.receivedArgs()).toHaveLength(1);
        });
        expect(server.receivedArgs()).toEqual([['{"id":1}']]);
        client.dispose();
    });

    it('reports an inbound event that carries no payload, in the order it arrived', async () => {
        server = await startSocketIoServer();
        const seen: unknown[] = [];
        const client = clientOf({
            onMessage: (message) => {
                seen.push(message.data);
            },
        });

        client.open();

        await waitFor(() => {
            expect(client.state).toBe('open');
        });

        // One connection delivers in order: the empty event is read before the one sent after it.
        server.broadcast('ping-none');
        server.broadcast('json', { after: true });

        await waitFor(() => {
            expect(seen).toHaveLength(2);
        });
        expect(seen).toEqual(['', '{"after":true}']);
        client.dispose();
    });
});
