import { mkdir, writeFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join } from 'node:path';

import { buildSchema, graphqlSync } from 'graphql';
import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { GRAPHQL_RESPONSE_ACCEPT, type HttpResponse } from '@mandor/schema';

import { SPILL_BYTES } from '../../src/request/body-limits.js';
import { approvedScripts } from './support/approved-scripts.js';
import { startSendFixture, type SendFixture } from './support/send-fixture.js';

const SCHEMA = buildSchema(`
    type Hero { id: ID! name: String }
    type Query { hero(id: ID!): Hero fail: String }
`);

/** What a GraphQL body asks, as the server reads it. */
const ASKED = z.object({
    query: z.string(),
    variables: z.record(z.string(), z.unknown()).optional(),
    operationName: z.string().optional(),
});

const ROOT = {
    hero: ({ id }: { id: string }) => ({ id, name: `Hero ${id}` }),
    fail: () => {
        throw new Error('no such hero');
    },
};

/**
 * A GraphQL server as the GraphQL over HTTP draft has it: it runs what the body asks, answers a
 * document that never ran with 400 and one that ran with 200, errors or not.
 */
function graphqlRoute(request: IncomingMessage, response: ServerResponse, body: string): boolean {
    if (request.url !== '/graphql') {
        return false;
    }

    const asked = ASKED.parse(JSON.parse(body));
    const result = graphqlSync({
        schema: SCHEMA,
        source: asked.query,
        rootValue: ROOT,
        variableValues: asked.variables,
        operationName: asked.operationName,
    });

    response.writeHead(result.data === undefined ? 400 : 200, {
        'content-type': 'application/graphql-response+json',
    });
    response.end(JSON.stringify(result));

    return true;
}

/** A 200 whose operation failed, past the size at which a body goes to disk. */
function paddedRoute(request: IncomingMessage, response: ServerResponse): boolean {
    if (request.url !== '/padded') {
        return false;
    }

    response.writeHead(200, { 'content-type': 'application/graphql-response+json' });
    response.end(
        JSON.stringify({
            data: { pad: 'x'.repeat(SPILL_BYTES) },
            errors: [{ message: 'no such hero' }],
        }),
    );

    return true;
}

let fixture: SendFixture | undefined;

async function started(scripts = approvedScripts()): Promise<SendFixture> {
    fixture = await startSendFixture(scripts, {
        route: (request, response, body) =>
            graphqlRoute(request, response, body) || paddedRoute(request, response),
        variables: [{ name: 'heroId', value: '7', enabled: true, secret: false }],
    });

    return fixture;
}

afterEach(async () => {
    await fixture?.stop();
    fixture = undefined;
});

function textOf(response: HttpResponse): unknown {
    return response.body?.kind === 'inline' && response.body.encoding === 'utf8'
        ? JSON.parse(response.body.text)
        : undefined;
}

const HERO = {
    url: '{{baseUrl}}/graphql',
    graphql: {
        query: 'query Hero($id: ID!) { hero(id: $id) { name } }\nquery Other { fail }',
        variables: '{ "id": "{{heroId}}" }',
        operationName: 'Hero',
    },
};

describe('sending a GraphQL request', () => {
    it('leaves as a JSON POST the server runs: variables resolved, the operation named', async () => {
        const sent = await started();
        const answer = await sent.sendGraphql(HERO);

        expect(sent.received[0]?.method).toBe('POST');
        expect(sent.received[0]?.headers['content-type']).toBe('application/json');
        expect(answer.ok && textOf(answer.value)).toEqual({ data: { hero: { name: 'Hero 7' } } });
        expect(answer.ok && answer.value.graphqlErrors).toBeUndefined();
    });

    /** The draft's own type first, so a server that speaks it answers its status codes. */
    it('asks for the GraphQL response type, then JSON, beside the other defaults', async () => {
        const sent = await started();

        await sent.sendGraphql(HERO);

        expect(sent.received[0]?.headers.accept).toBe(GRAPHQL_RESPONSE_ACCEPT);
        expect(sent.received[0]?.headers['user-agent']).toBe('Mandor/1.0');
    });

    it('lets the Accept the request wrote win', async () => {
        const sent = await started();

        await sent.sendGraphql({
            ...HERO,
            headers: [{ key: 'Accept', value: 'application/json', enabled: true }],
        });

        expect(sent.received[0]?.headers.accept).toBe('application/json');
    });

    it('lets the Accept of a folder above it win', async () => {
        const sent = await started();
        const file = join(sent.root, 'workspaces', 'payments', 'collections', 'orders');

        await mkdir(file, { recursive: true });
        await writeFile(
            join(file, 'collection.yaml'),
            'name: Orders\nheaders:\n  - key: Accept\n    value: application/json\n    enabled: true\n',
            'utf8',
        );
        await sent.sendGraphql(HERO);

        expect(sent.received[0]?.headers.accept).toBe('application/json');
    });

    it('lets the Accept a script set win', async () => {
        const sent = await started();
        const source = 'mandor.request.headers.set("Accept", "application/json");';

        await sent.sendGraphql({ ...HERO, scripts: { onBeforeRequest: { source } } });

        expect(sent.received[0]?.headers.accept).toBe('application/json');
    });

    it('reads the errors of an operation that ran, answered with 200', async () => {
        const sent = await started();
        const answer = await sent.sendGraphql({
            ...HERO,
            graphql: { query: '{ fail }', variables: '' },
        });

        expect(answer).toMatchObject({
            ok: true,
            value: { status: 200, graphqlErrors: { count: 1, messages: ['no such hero'] } },
        });
    });

    it('reads the errors of a document that never ran, answered with 400', async () => {
        const sent = await started();
        const answer = await sent.sendGraphql({
            ...HERO,
            graphql: { query: '{ nope }', variables: '' },
        });

        expect(answer).toMatchObject({
            ok: true,
            value: { status: 400, graphqlErrors: { count: 1 } },
        });
    });

    /** C4: an answer that spilled to disk was read as if it had no errors at all. */
    it('reads the errors of an answer past the size that spills, from the file it went to', async () => {
        const sent = await started();
        const answer = await sent.sendGraphql({
            ...HERO,
            url: '{{baseUrl}}/padded',
            graphql: { query: '{ fail }', variables: '' },
        });

        expect(answer).toMatchObject({
            ok: true,
            value: {
                status: 200,
                body: { kind: 'stored' },
                graphqlErrors: { count: 1, messages: ['no such hero'] },
            },
        });
        expect(answer.ok && answer.value.graphqlUninspected).toBeUndefined();
    });
});
