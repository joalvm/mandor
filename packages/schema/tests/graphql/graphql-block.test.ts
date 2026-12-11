import { describe, expect, it } from 'vitest';

import { graphqlBlockSchema } from '../../src/graphql/graphql-block.js';
import { graphqlRequestItemSchema } from '../../src/request/graphql-request-item-schema.js';
import { requestBodySchema } from '../../src/request/request-item-schema.js';

describe('a GraphQL block', () => {
    it('fills a block nobody wrote with an empty query and empty variables', () => {
        expect(graphqlBlockSchema.parse({})).toEqual({ query: '', variables: '' });
    });

    it('keeps the query, the variables and the operation as written', () => {
        const block = { query: '{ a }', variables: '{"a": {{token}}}', operationName: 'Q' };

        expect(graphqlBlockSchema.parse(block)).toEqual(block);
    });

    it('is what a request of GraphQL holds, under its own key', () => {
        const item = graphqlRequestItemSchema.parse({ name: 'Hero', graphql: { query: '{ a }' } });

        expect(item.graphql).toEqual({ query: '{ a }', variables: '' });
    });

    it('is no body of a request of HTTP', () => {
        expect(requestBodySchema.safeParse({ query: '{ a }', type: 'graphql' }).success).toBe(
            false,
        );
    });

    it('refuses a query that is not text', () => {
        expect(graphqlBlockSchema.safeParse({ query: 1 }).success).toBe(false);
    });
});
