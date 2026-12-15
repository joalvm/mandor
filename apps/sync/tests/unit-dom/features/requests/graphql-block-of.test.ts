import {
    createSendableItem,
    GRAPHQL_REQUEST_ITEM_KIND,
    REQUEST_ITEM_KIND,
    sendableItemSchema,
} from '@mandor/schema';
import { describe, expect, it } from 'vitest';

import { graphqlBlockOf } from '../../../../src/renderer/features/requests/lib/graphql-block-of.js';

const WRITTEN = { operationName: 'List', query: 'query List { a }', variables: '{}' };

describe('the operation a request carries', () => {
    it('is the block of a GraphQL request, as it was written', () => {
        const request = sendableItemSchema.parse({
            graphql: WRITTEN,
            kind: GRAPHQL_REQUEST_ITEM_KIND,
            name: 'Orders',
        });

        expect(graphqlBlockOf(request)).toEqual(WRITTEN);
    });

    it('is the empty block of a GraphQL request nobody wrote into yet', () => {
        const request = createSendableItem({ kind: GRAPHQL_REQUEST_ITEM_KIND, name: 'Orders' });

        expect(graphqlBlockOf(request)).toEqual({ query: '', variables: '' });
    });

    it('is nothing in a request of HTTP', () => {
        const request = createSendableItem({ kind: REQUEST_ITEM_KIND, name: 'Orders' });

        expect(graphqlBlockOf(request)).toBeUndefined();
    });
});
