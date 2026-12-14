import type { IncomingMessage, ServerResponse } from 'node:http';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { startRunFixture, type RunFixture } from './support/run-fixture.js';

/** What the server answers the two urls that go wrong: a 500, and a 200 whose operation failed. */
const ANSWERS: Partial<Record<string, { status: number; body: unknown }>> = {
    '/boom': { status: 500, body: { message: 'boom' } },
    '/hero-errors': { status: 200, body: { data: null, errors: [{ message: 'no such hero' }] } },
};

function failing(request: IncomingMessage, response: ServerResponse): boolean {
    const answer = ANSWERS[request.url ?? ''];

    if (answer === undefined) {
        return false;
    }

    response.writeHead(answer.status, { 'content-type': 'application/json' });
    response.end(JSON.stringify(answer.body));

    return true;
}

const HERO = {
    url: '{{baseUrl}}/hero-errors',
    graphql: { query: 'query Hero { hero { name } }', variables: '' },
};

let fixture: RunFixture;

beforeEach(async () => {
    fixture = await startRunFixture({ route: failing });
    await fixture.file('checks/collection.yaml', 'name: Checks\norder: [broken, fine]\n');
    await fixture.request('checks/broken', { name: 'Broken', url: '{{baseUrl}}/boom' });
    await fixture.request('checks/fine', { name: 'Fine', url: '{{baseUrl}}/echo' });
});

afterEach(async () => {
    await fixture.stop();
});

function onResponse(source: string) {
    return { scripts: { onResponse: { source } } };
}

function urls(): string[] {
    return fixture.server.received.map(({ url }) => url);
}

describe('a request no test checked', () => {
    /** Today's green stays green: only the report learns what nobody checked. */
    it('passes by default, however it answered, and is counted as not verified', async () => {
        const run = await fixture.run({ path: 'checks' });

        expect(run).toMatchObject({
            ok: true,
            value: {
                steps: [
                    {
                        status: 500,
                        verified: false,
                        failure: null,
                        passed: true,
                        scriptsSkipped: false,
                    },
                    { status: 200, verified: false, failure: null, passed: true },
                ],
                totals: { requests: 2, failed: 0, unverified: 2 },
                passed: true,
            },
        });
    });

    it('fails with its status when it is strict, and nothing else changes', async () => {
        const run = await fixture.run({ path: 'checks', strict: true });

        expect(run).toMatchObject({
            ok: true,
            value: {
                steps: [
                    { status: 500, verified: false, failure: 'status', passed: false },
                    { status: 200, verified: false, failure: null, passed: true },
                ],
                totals: { requests: 2, failed: 1, unverified: 2 },
                passed: false,
            },
        });
    });

    it('fails with the errors of GraphQL of a 200 when it is strict, and names the operation', async () => {
        await fixture.graphql('checks/hero', HERO);

        const lenient = await fixture.run({ path: 'checks/hero' });
        const strict = await fixture.run({ path: 'checks/hero', strict: true });

        expect(lenient).toMatchObject({
            ok: true,
            value: { steps: [{ operationName: 'Hero', failure: null, passed: true }] },
        });
        expect(strict).toMatchObject({
            ok: true,
            value: {
                steps: [{ operationName: 'Hero', failure: 'graphql-errors', passed: false }],
                totals: { failed: 1, unverified: 1 },
                passed: false,
            },
        });
    });
});

describe('a request a test checked', () => {
    beforeEach(async () => {
        await fixture.request('checks/broken', {
            name: 'Broken',
            url: '{{baseUrl}}/boom',
            ...onResponse("mandor.test('answers', () => {});"),
        });
    });

    /** The request chose what to check: a 500 it expected is its own business. */
    it('passes over a 500 in both modes, verified', async () => {
        const lenient = await fixture.run({ path: 'checks/broken' });
        const strict = await fixture.run({ path: 'checks/broken', strict: true });

        for (const run of [lenient, strict]) {
            expect(run).toMatchObject({
                ok: true,
                value: {
                    steps: [{ status: 500, verified: true, failure: null, passed: true }],
                    totals: { failed: 0, tests: 1, unverified: 0 },
                    passed: true,
                },
            });
        }
    });

    it('fails with its tests when one fails, in both modes', async () => {
        await fixture.request('checks/broken', {
            name: 'Broken',
            url: '{{baseUrl}}/boom',
            ...onResponse("mandor.test('is 200', () => { throw new Error('got 500'); });"),
        });

        const lenient = await fixture.run({ path: 'checks/broken' });
        const strict = await fixture.run({ path: 'checks/broken', strict: true });

        for (const run of [lenient, strict]) {
            expect(run).toMatchObject({
                ok: true,
                value: { steps: [{ verified: true, failure: 'tests', passed: false }] },
            });
        }
    });
});

describe('a run that is strict and told to bail', () => {
    it('stops at the first request it fails, and sends no other', async () => {
        const run = await fixture.run({ path: 'checks', strict: true, bail: true });

        expect(run).toMatchObject({
            ok: true,
            value: { steps: [{ failure: 'status' }], stopped: 'bail', passed: false },
        });
        expect(urls()).toEqual(['/boom']);
    });

    it('goes on past a request it does not fail without strict', async () => {
        const run = await fixture.run({ path: 'checks', bail: true });

        expect(run).toMatchObject({ ok: true, value: { stopped: null, passed: true } });
        expect(urls()).toEqual(['/boom', '/echo']);
    });
});

describe('a run that sends without scripts', () => {
    beforeEach(async () => {
        await fixture.request('checks/fine', {
            name: 'Fine',
            url: '{{baseUrl}}/echo',
            ...onResponse("mandor.test('answers', () => {});"),
        });
    });

    it('says so on every step, and none is verified: no test ran', async () => {
        const run = await fixture.run({ path: 'checks/fine', skipScripts: true });

        expect(run).toMatchObject({
            ok: true,
            value: {
                steps: [{ tests: [], verified: false, scriptsSkipped: true, passed: true }],
                totals: { tests: 0, unverified: 1 },
            },
        });
    });

    it('says nothing of it when the scripts run', async () => {
        const run = await fixture.run({ path: 'checks/fine' });

        expect(run).toMatchObject({
            ok: true,
            value: {
                steps: [{ verified: true, scriptsSkipped: false }],
                totals: { unverified: 0 },
            },
        });
    });
});

describe('the operation a GraphQL request ran', () => {
    it('is the one it names among several, and the first named one when it names none', async () => {
        const query = 'query A { a } query B { b }';

        await fixture.graphql('checks/named', {
            url: '{{baseUrl}}/echo',
            graphql: { query, variables: '', operationName: 'B' },
        });
        await fixture.graphql('checks/unnamed', {
            url: '{{baseUrl}}/echo',
            graphql: { query, variables: '' },
        });

        const named = await fixture.run({ path: 'checks/named' });
        const unnamed = await fixture.run({ path: 'checks/unnamed' });

        expect(named.ok && named.value.steps[0]?.operationName).toBe('B');
        expect(unnamed.ok && unnamed.value.steps[0]?.operationName).toBe('A');
    });

    it('is not there for an operation with no name, nor for a request of HTTP', async () => {
        await fixture.graphql('checks/anonymous', {
            url: '{{baseUrl}}/echo',
            graphql: { query: '{ hero { name } }', variables: '' },
        });

        const anonymous = await fixture.run({ path: 'checks/anonymous' });
        const http = await fixture.run({ path: 'checks/fine' });

        expect(anonymous.ok && anonymous.value.steps[0]).not.toHaveProperty('operationName');
        expect(http.ok && http.value.steps[0]).not.toHaveProperty('operationName');
    });
});
