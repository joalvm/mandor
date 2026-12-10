import { describe, expect, it } from 'vitest';

import { graphqlRequestItemSchema } from '../../src/request/graphql-request-item-schema.js';
import { createRequestItem } from '../../src/request/create-request-item.js';
import { GRAPHQL_MARK, sendableItemMark } from '../../src/request/sendable-item-mark.js';

describe('the mark of a request that is sent', () => {
    it('is the method of a request', () => {
        const item = {
            kind: 'request' as const,
            ...{ ...createRequestItem({ name: 'a' }), method: 'PATCH' },
        };

        expect(sendableItemMark(item)).toBe('PATCH');
    });

    it('is GQL for a GraphQL request, which has no method of its own', () => {
        const item = { kind: 'graphql' as const, ...graphqlRequestItemSchema.parse({ name: 'a' }) };

        expect(sendableItemMark(item)).toBe(GRAPHQL_MARK);
        expect(GRAPHQL_MARK).toBe('GQL');
    });
});
