import { describe, expect, it } from 'vitest';

import { withGraphqlQuery } from '../../src/lib/with-graphql-query.js';

const BLOCK = {
    operationName: 'Orders',
    query: 'query Orders { orders { id } }',
    variables: '{}',
};

describe('the block a GraphQL query leaves behind', () => {
    it('keeps the operation while the document still holds it', () => {
        const query = 'query Orders { orders { id total } }';

        expect(withGraphqlQuery(BLOCK, query)).toEqual({ ...BLOCK, query });
    });

    it('drops the operation the document no longer names', () => {
        expect(withGraphqlQuery(BLOCK, 'query Users { users { id } }')).toEqual({
            query: 'query Users { users { id } }',
            variables: '{}',
        });
    });

    it('keeps the operation while the query is half typed and does not parse', () => {
        expect(withGraphqlQuery(BLOCK, 'query Users {')).toEqual({
            ...BLOCK,
            query: 'query Users {',
        });
    });
});
