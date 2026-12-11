import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { startRunFixture, type RunFixture } from './support/run-fixture.js';

const QUERY = 'query Hero($id: ID!) { hero(id: $id) { name } }';

/** A request of HTTP as releases before the GraphQL request wrote one with a GraphQL body. */
function oldFile(name: string, method: string): string {
    return [
        'kind: request',
        `name: ${name}`,
        `url: '{{baseUrl}}/echo?step=${name}'`,
        `method: ${method}`,
        'body:',
        '  type: graphql',
        `  query: '${QUERY}'`,
        `  variables: '{ "id": "7" }'`,
        '  operationName: Hero',
        '',
    ].join('\n');
}

let fixture: RunFixture;

beforeEach(async () => {
    fixture = await startRunFixture();
    await fixture.file('saga/collection.yaml', 'name: Saga\norder: [old, now, kept]\n');
    await fixture.file('saga/old.yaml', oldFile('old', 'POST'));
    await fixture.graphql('saga/now', {
        url: '{{baseUrl}}/echo?step=now',
        graphql: { query: QUERY, variables: '{ "id": "7" }', operationName: 'Hero' },
    });
    await fixture.file('saga/kept.yaml', oldFile('kept', 'PUT'));
});

afterEach(async () => {
    await fixture.stop();
});

describe('a run over a request an old file saved with a GraphQL body', () => {
    it('reaches the server as the GraphQL request that replaced it does', async () => {
        const run = await fixture.run({ path: 'saga' });
        const [old, now] = fixture.server.received;

        expect(old?.method).toBe(now?.method);
        expect(JSON.parse(old?.body ?? '')).toEqual(JSON.parse(now?.body ?? ''));
        expect(run).toMatchObject({ ok: true, value: { totals: { requests: 3, failed: 0 } } });
    });

    it('keeps the method of one that did not go by POST, with the operation as its JSON body', async () => {
        await fixture.run({ path: 'saga/kept' });
        const [kept] = fixture.server.received;

        expect(kept?.method).toBe('PUT');
        expect(JSON.parse(kept?.body ?? '')).toEqual({
            query: QUERY,
            operationName: 'Hero',
            variables: { id: '7' },
        });
    });
});
