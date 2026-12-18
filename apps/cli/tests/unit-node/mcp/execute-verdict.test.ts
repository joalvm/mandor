import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';

import type { McpAllow } from '../../../src/mcp/mcp-options.js';
import {
    type CliFixture,
    onResponse,
    seedOrders,
    startCliFixture,
} from '../support/cli-fixture.js';
import { type McpSession, startMcpSession } from '../support/mcp-session.js';

let fixture: CliFixture;
let session: McpSession | undefined;

beforeEach(async () => {
    fixture = await startCliFixture();
    await seedOrders(fixture);
});

afterEach(async () => {
    await session?.close();
    session = undefined;
    await fixture.stop();
});

/** A server started with `--allow-execute` and whatever else `allow` opens. */
async function served(allow: Partial<McpAllow> = {}): Promise<McpSession> {
    session = await startMcpSession(fixture.appData, { allow: { execute: true, ...allow } });

    return session;
}

/** What an agent reads of whether a test checked a request, and why it failed if it did. */
const VERDICT = z.object({
    passed: z.boolean(),
    verified: z.boolean(),
    failure: z.enum(['error', 'tests', 'status', 'graphql-errors', 'graphql-unread']).nullable(),
});

describe('the verdict of what is sent', () => {
    const GRAPHQL_SENT = VERDICT.extend({
        operationName: z.string().optional(),
        graphqlErrors: z.object({ count: z.number(), messages: z.array(z.string()) }).optional(),
        graphqlUninspected: z.literal(true).optional(),
    });

    it('tells a request no test checked is not verified, though it passed', async () => {
        const sent = await (
            await served()
        ).json('send_request', { id: 'payments/orders/list' }, VERDICT);

        expect(sent).toEqual({ passed: true, verified: false, failure: null });
    });

    it('tells a request a test checked is verified', async () => {
        await fixture.request('orders/list', {
            name: 'List',
            url: '{{baseUrl}}/echo',
            ...onResponse("mandor.test('answers', () => {});"),
        });

        const sent = await (
            await served({ scripts: true })
        ).json('send_request', { id: 'payments/orders/list' }, VERDICT);

        expect(sent).toEqual({ passed: true, verified: true, failure: null });
    });

    /** The 200 of a GraphQL answer hides what failed: the agent is told, and `passed` stays as it was. */
    it('tells the errors of GraphQL inside a 200, and the operation that sent them', async () => {
        await fixture.graphql('orders/hero', {
            url: '{{baseUrl}}/hero-errors',
            graphql: { query: 'query Hero { hero { name } }', variables: '' },
        });

        const sent = await (
            await served()
        ).json('send_request', { id: 'payments/orders/hero' }, GRAPHQL_SENT);

        expect(sent).toEqual({
            passed: true,
            verified: false,
            failure: null,
            operationName: 'Hero',
            graphqlErrors: { count: 1, messages: ['no such hero'] },
        });
    });

    it('tells nothing of GraphQL errors for an answer that has none', async () => {
        const answer = await (await served()).call('send_request', { id: 'payments/orders/list' });

        expect(answer.text).not.toContain('graphqlErrors');
    });

    /** Too large to read is not the same as having no errors: the agent is told nobody looked. */
    it('tells a GraphQL answer too large to read was not checked, and no errors from it', async () => {
        await fixture.graphql('orders/hero', {
            url: '{{baseUrl}}/too-large',
            graphql: { query: 'query Hero { hero { name } }', variables: '' },
        });

        const sent = await (
            await served()
        ).json('send_request', { id: 'payments/orders/hero' }, GRAPHQL_SENT);

        expect(sent).toEqual({
            passed: true,
            verified: false,
            failure: null,
            operationName: 'Hero',
            graphqlUninspected: true,
        });
    });

    it('tells nothing of having not checked an answer that was read', async () => {
        await fixture.graphql('orders/hero', {
            url: '{{baseUrl}}/hero-errors',
            graphql: { query: 'query Hero { hero { name } }', variables: '' },
        });

        const agent = await served();
        const hero = await agent.call('send_request', { id: 'payments/orders/hero' });
        const list = await agent.call('send_request', { id: 'payments/orders/list' });

        expect(hero.text).not.toContain('graphqlUninspected');
        expect(list.text).not.toContain('graphqlUninspected');
    });
});

const VERDICTS = z.object({
    passed: z.boolean(),
    totals: z.object({ requests: z.number(), failed: z.number(), unverified: z.number() }),
    requests: z.array(VERDICT.extend({ id: z.string(), operationName: z.string().optional() })),
});

describe('what a run of a collection says no test checked', () => {
    beforeEach(async () => {
        await fixture.request('orders/list', { name: 'List', url: '{{baseUrl}}/boom' });
    });

    it('counts the requests no test checked, and tells each as not verified', async () => {
        const run = await (
            await served()
        ).json('run_collection', { id: 'payments/orders' }, VERDICTS);

        expect(run.totals).toEqual({ requests: 2, failed: 0, unverified: 2 });
        expect(run.requests.map(({ verified, failure }) => ({ verified, failure }))).toEqual([
            { verified: false, failure: null },
            { verified: false, failure: null },
        ]);
    });

    /** Without `strict` a 500 no test looked at is a request that passed, as it always was. */
    it('passes a request that answered 500 with no test, unless it is strict', async () => {
        const agent = await served();
        const lenient = await agent.json('run_collection', { id: 'payments/orders' }, VERDICTS);
        const strict = await agent.json(
            'run_collection',
            { id: 'payments/orders', strict: true },
            VERDICTS,
        );

        expect(lenient).toMatchObject({ passed: true, totals: { failed: 0, unverified: 2 } });
        expect(strict).toMatchObject({ passed: false, totals: { failed: 1, unverified: 2 } });
        expect(strict.requests.map(({ passed, failure }) => ({ passed, failure }))).toEqual([
            { passed: true, failure: null },
            { passed: false, failure: 'status' },
        ]);
    });

    it('leaves to its tests a request they checked, strict or not', async () => {
        await fixture.request('orders/list', {
            name: 'List',
            url: '{{baseUrl}}/boom',
            ...onResponse("mandor.test('fails as it should', () => {});"),
        });

        const run = await (
            await served({ scripts: true })
        ).json('run_collection', { id: 'payments/orders', strict: true }, VERDICTS);

        expect(run).toMatchObject({ passed: true, totals: { failed: 0, unverified: 1 } });
        expect(run.requests[1]).toMatchObject({ verified: true, failure: null });
    });

    it('names the operation of a request of GraphQL, and fails its errors when it is strict', async () => {
        await fixture.graphql('orders/hero', {
            url: '{{baseUrl}}/hero-errors',
            graphql: { query: 'query Hero { hero { name } }', variables: '' },
        });
        await fixture.file('orders/collection.yaml', 'name: Orders\norder: [create, list, hero]\n');

        const run = await (
            await served()
        ).json('run_collection', { id: 'payments/orders', strict: true }, VERDICTS);

        expect(run.requests[2]).toMatchObject({
            id: 'payments/orders/hero',
            operationName: 'Hero',
            failure: 'graphql-errors',
            passed: false,
        });
    });

    it('fails a GraphQL answer too large to read when it is strict, and not before', async () => {
        await fixture.graphql('orders/hero', {
            url: '{{baseUrl}}/too-large',
            graphql: { query: 'query Hero { hero { name } }', variables: '' },
        });
        await fixture.file('orders/collection.yaml', 'name: Orders\norder: [create, list, hero]\n');

        const agent = await served();
        const lenient = await agent.json('run_collection', { id: 'payments/orders' }, VERDICTS);
        const strict = await agent.json(
            'run_collection',
            { id: 'payments/orders', strict: true },
            VERDICTS,
        );

        expect(lenient.requests[2]).toMatchObject({ failure: null, passed: true });
        expect(strict.requests[2]).toMatchObject({
            id: 'payments/orders/hero',
            failure: 'graphql-unread',
            passed: false,
        });
    });
});
