import { describe, expect, it } from 'vitest';

import { graphqlBlockSchema } from '../../src/graphql/graphql-block.js';
import { requestBodySchema } from '../../src/request/request-item-schema.js';

describe('a GraphQL block', () => {
    it('fills a block nobody wrote with an empty query and empty variables', () => {
        expect(graphqlBlockSchema.parse({})).toEqual({ query: '', variables: '' });
    });

    it('keeps the query, the variables and the operation as written', () => {
        const block = { query: '{ a }', variables: '{"a": {{token}}}', operationName: 'Q' };

        expect(graphqlBlockSchema.parse(block)).toEqual(block);
    });

    it('is what the GraphQL body of a request holds, with its type first', () => {
        const body = requestBodySchema.parse({ query: '{ a }', type: 'graphql' });

        expect(body).toEqual({ type: 'graphql', query: '{ a }', variables: '' });
        expect(Object.keys(body)).toEqual(['type', 'query', 'variables']);
    });

    it('refuses a query that is not text', () => {
        expect(graphqlBlockSchema.safeParse({ query: 1 }).success).toBe(false);
    });
});
