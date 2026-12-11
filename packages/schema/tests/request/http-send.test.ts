import { describe, expect, it } from 'vitest';

import { createRequestItem } from '../../src/request/create-request-item.js';
import { graphqlRequestItemSchema } from '../../src/request/graphql-request-item-schema.js';
import { httpSendOf } from '../../src/request/http-send.js';

const ANSWER = { status: '200', contentType: 'application/json', body: '{}' };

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

    /** The formats that keep GraphQL as a body read an example the way it leaves. */
    it('turns the operation an example changes into the body that example leaves with', () => {
        const item = graphqlRequestItemSchema.parse({
            name: 'Hero',
            graphql: GRAPHQL,
            examples: [
                {
                    ...ANSWER,
                    name: 'other hero',
                    request: { graphql: { query: '{ hero }', variables: '' } },
                },
                { ...ANSWER, name: 'same hero', request: { description: 'again' } },
                { ...ANSWER, name: 'as is', status: '404' },
            ],
        });

        expect(
            httpSendOf({ kind: 'graphql', ...item }).examples.map(({ request }) => request),
        ).toEqual([
            { body: { type: 'graphql', query: '{ hero }', variables: '' } },
            { description: 'again' },
            undefined,
        ]);
    });
});
