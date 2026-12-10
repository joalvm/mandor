import { describe, expect, it } from 'vitest';

import { createRequestItem, graphqlRequestItemSchema } from '@mandor/schema';

import { httpSendOf } from '../../src/request/http-send.js';

const GRAPHQL = {
    query: 'query Hero($id: ID!) { hero(id: $id) { name } }',
    variables: '{ "id": "{{heroId}}" }',
    operationName: 'Hero',
};

describe('the HTTP request an item of the collection leaves as', () => {
    it('is the request itself, for a request of HTTP', () => {
        const request = { ...createRequestItem({ name: 'List' }), method: 'GET' };

        expect(httpSendOf({ kind: 'request', ...request })).toEqual(request);
    });

    it('is a POST whose body is the operation, for a GraphQL request', () => {
        const item = graphqlRequestItemSchema.parse({
            name: 'Hero',
            url: '{{baseUrl}}/graphql',
            headers: [{ key: 'X-Team', value: 'saga', enabled: true }],
            graphql: GRAPHQL,
            schema: 'saga',
            description: 'Who the hero is.',
        });
        const sent = httpSendOf({ kind: 'graphql', ...item });

        expect(sent).toEqual({
            name: 'Hero',
            method: 'POST',
            url: '{{baseUrl}}/graphql',
            query: [],
            headers: [{ key: 'X-Team', value: 'saga', enabled: true }],
            pathParams: [],
            body: { type: 'graphql', ...GRAPHQL },
            examples: [],
            settings: {},
            description: 'Who the hero is.',
        });
    });

    /** The saved schema only feeds the editor: it never reaches the wire. */
    it('leaves the schema a GraphQL request names behind', () => {
        const item = graphqlRequestItemSchema.parse({ name: 'Hero', schema: 'saga' });

        expect(httpSendOf({ kind: 'graphql', ...item })).not.toHaveProperty('schema');
    });
});
