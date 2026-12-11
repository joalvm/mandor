import { afterEach, describe, expect, it } from 'vitest';

import { type GraphqlServer, startGraphqlServer } from '../support/graphql-server.js';
import { watchGraphqlClient, type GraphqlClientWatch } from '../support/graphql-client-watch.js';
import { waitFor } from '../support/wait-for.js';

let server: GraphqlServer | undefined;
let watched: GraphqlClientWatch | undefined;

afterEach(async () => {
    watched?.client.dispose();
    await server?.close();
    server = undefined;
    watched = undefined;
});

async function opened(
    options: Parameters<typeof watchGraphqlClient>[1] = {},
): Promise<GraphqlClientWatch> {
    server = await startGraphqlServer();
    watched = watchGraphqlClient(server.url, options);
    watched.client.open();
    await waitFor(() => {
        expect(watched?.client.state).toBe('open');
    });

    return watched;
}

/** What the client read, by the kind of frame, so a test reads the conversation. */
function kindsOf(watch: GraphqlClientWatch): (string | undefined)[] {
    return watch.messages.map((message) => message.graphql?.kind);
}

describe('a GraphQL socket against a graphql-ws server', () => {
    /** An open socket is one the server accepted: `open` is the acknowledgement, not the dial. */
    it('greets the server and reports itself open only once it acknowledged', async () => {
        const { client, states, sent } = await opened();

        expect(states).toEqual(['connecting', 'open']);
        expect(client.state).toBe('open');
        expect(sent).toMatchObject([
            { data: '{"type":"connection_init"}', graphql: { kind: 'init' } },
        ]);
    });

    it('carries the connection params in the greeting', async () => {
        await opened({ connectionParams: { token: 'secret' } });

        expect(server?.params()).toEqual([{ token: 'secret' }]);
    });

    it('runs a query: what it asks, what comes back and that it is over', async () => {
        const watch = await opened();
        const written = watch.client.operations.start('q1', { query: '{ hello }' });

        await waitFor(() => {
            expect(kindsOf(watch)).toEqual(['ack', 'next', 'complete']);
        });

        expect(written).toBe('{"type":"subscribe","id":"q1","payload":{"query":"{ hello }"}}');
        expect(watch.messages[1]).toMatchObject({
            graphql: { kind: 'next', operationId: 'q1', payload: { data: { hello: 'world' } } },
        });
        expect(watch.messages[2]).toMatchObject({
            graphql: { kind: 'complete', operationId: 'q1' },
        });
    });

    it('runs the operation it was told to and no other', async () => {
        const watch = await opened();

        watch.client.operations.start('q2', {
            query: 'query A { hello } query B { boom }',
            operationName: 'A',
        });

        await waitFor(() => {
            expect(kindsOf(watch)).toContain('complete');
        });

        expect(watch.messages[1]).toMatchObject({
            graphql: { payload: { data: { hello: 'world' } } },
        });
    });

    it('hears every event of a subscription before it completes', async () => {
        const watch = await opened();

        watch.client.operations.start('s1', { query: 'subscription { count }' });

        await waitFor(() => {
            expect(kindsOf(watch)).toEqual(['ack', 'next', 'next', 'next', 'complete']);
        });
    });

    it('stops a subscription the server holds, and the server hears it', async () => {
        const watch = await opened();

        watch.client.operations.start('s2', { query: 'subscription { ticks }' });
        await waitFor(() => {
            expect(kindsOf(watch)).toEqual(['ack', 'next']);
        });

        const written = watch.client.operations.stop('s2');

        await waitFor(() => {
            expect(server?.stopped()).toBe(1);
        });

        expect(written).toBe('{"type":"complete","id":"s2"}');
    });

    it('hears an operation the server refuses as an error of that operation', async () => {
        const watch = await opened();

        watch.client.operations.start('e1', { query: '{ nope }' });

        await waitFor(() => {
            expect(kindsOf(watch)).toEqual(['ack', 'error']);
        });

        const graphql = watch.messages[1]?.graphql;

        expect(graphql).toMatchObject({ kind: 'error', operationId: 'e1' });
        expect(graphql?.payload).toHaveLength(1);
    });

    /** What the person typed in the composer leaves untouched, in whatever protocol they chose. */
    it('sends a frame written by hand as it is', async () => {
        const watch = await opened();

        watch.client.send('{"type":"ping"}');

        await waitFor(() => {
            expect(kindsOf(watch)).toEqual(['ack', 'pong']);
        });
    });

    it('reports the close a server made with its code and its reason', async () => {
        const watch = await opened();

        server?.closeClients(4403, 'Forbidden');

        await waitFor(() => {
            expect(watch.closes).toEqual([{ code: 4403, reason: 'Forbidden' }]);
        });

        expect(watch.states.at(-1)).toBe('closed');
    });

    it('closes by its own hand with the normal code', async () => {
        const watch = await opened();

        watch.client.close();

        await waitFor(() => {
            expect(watch.closes).toEqual([{ code: 1000, reason: '' }]);
        });

        expect(watch.states.slice(-2)).toEqual(['closing', 'closed']);
    });
});
