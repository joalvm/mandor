import { describe, expect, it } from 'vitest';

import type { GraphqlRequestItem } from '../../src/request/graphql-request-item.js';
import { graphqlRequestItemSchema } from '../../src/request/graphql-request-item-schema.js';

const HERO: GraphqlRequestItem = {
    name: 'hero',
    url: '{{baseUrl}}/graphql',
    query: [],
    headers: [{ key: 'X-Team', value: 'saga', enabled: true }],
    pathParams: [],
    graphql: {
        query: 'query Hero($id: ID!) { hero(id: $id) { name } }',
        variables: '{ "id": "{{heroId}}" }',
        operationName: 'Hero',
    },
    schema: 'saga',
    examples: [],
    settings: { timeoutMs: 10000 },
};

describe('graphqlRequestItemSchema', () => {
    it('reads a GraphQL request and writes it back the same', () => {
        const parsed = graphqlRequestItemSchema.parse(HERO);

        expect(parsed).toEqual(HERO);
        expect(graphqlRequestItemSchema.parse(parsed)).toEqual(parsed);
    });

    it('reads one nobody wrote yet: an empty operation, no schema of its own', () => {
        const parsed = graphqlRequestItemSchema.parse({ name: 'nuevo' });

        expect(parsed).toEqual({
            name: 'nuevo',
            url: '',
            query: [],
            headers: [],
            pathParams: [],
            graphql: { query: '', variables: '' },
            examples: [],
            settings: {},
        });
    });

    /** Method, body and body schema are what HTTP has and GraphQL does not: they never come in. */
    it('leaves out the method, the body and the schema of a body', () => {
        const parsed = graphqlRequestItemSchema.parse({
            ...HERO,
            method: 'PUT',
            body: { type: 'json', content: '{}' },
            bodySchema: '{"type":"object"}',
        });

        expect(parsed).toEqual(HERO);
    });

    it('refuses a schema that names no saved one of the workspace', () => {
        expect(graphqlRequestItemSchema.safeParse({ ...HERO, schema: '../saga' }).success).toBe(
            false,
        );
    });

    it('gives each example the schema an old file kept by its status', () => {
        const parsed = graphqlRequestItemSchema.parse({
            ...HERO,
            examples: [{ name: 'ok', status: '200', contentType: 'application/json', body: '{}' }],
            responseSchemas: { '200': '{"type":"object"}' },
        });

        expect(parsed.examples[0]?.schema).toBe('{"type":"object"}');
        expect(parsed).not.toHaveProperty('responseSchemas');
    });
});
