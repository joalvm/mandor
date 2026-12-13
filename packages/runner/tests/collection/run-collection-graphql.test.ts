import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { startRunFixture, type RunFixture } from './support/run-fixture.js';

let fixture: RunFixture;

beforeEach(async () => {
    fixture = await startRunFixture();
    await fixture.file('saga/collection.yaml', 'name: Saga\norder: [login, hero, logout]\n');
    await fixture.request('saga/login', { name: 'Login', url: '{{baseUrl}}/echo?step=login' });
    await fixture.graphql('saga/hero', {
        url: '{{baseUrl}}/echo?step=hero',
        graphql: {
            query: 'query Hero($id: ID!) { hero(id: $id) { name } }',
            variables: '{ "id": "7" }',
            operationName: 'Hero',
        },
    });
    await fixture.request('saga/logout', { name: 'Logout', url: '{{baseUrl}}/echo?step=logout' });
});

afterEach(async () => {
    await fixture.stop();
});

describe('a run with GraphQL requests', () => {
    it('sends them in their place among the others, as JSON POSTs the server can run', async () => {
        const run = await fixture.run({ path: 'saga' });
        const hero = fixture.server.received[1];

        expect(fixture.server.received.map(({ url }) => url)).toEqual([
            '/echo?step=login',
            '/echo?step=hero',
            '/echo?step=logout',
        ]);
        expect(hero?.method).toBe('POST');
        expect(JSON.parse(hero?.body ?? '')).toEqual({
            query: 'query Hero($id: ID!) { hero(id: $id) { name } }',
            variables: { id: '7' },
            operationName: 'Hero',
        });
        expect(run).toMatchObject({
            ok: true,
            value: { totals: { requests: 3, failed: 0 }, passed: true },
        });
    });

    it('runs a GraphQL request pointed at alone', async () => {
        const run = await fixture.run({ path: 'saga/hero' });

        expect(fixture.server.received.map(({ url }) => url)).toEqual(['/echo?step=hero']);
        expect(run).toMatchObject({
            ok: true,
            value: { steps: [{ id: 'saga/hero', status: 200 }] },
        });
    });
});
