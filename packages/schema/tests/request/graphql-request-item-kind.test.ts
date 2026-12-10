import { describe, expect, it } from 'vitest';

import { GRAPHQL_REQUEST_ITEM_KIND } from '../../src/request/graphql-request-item-kind.js';

describe('GRAPHQL_REQUEST_ITEM_KIND', () => {
    it('names the kind a GraphQL request of the collection of Sync carries', () => {
        expect(GRAPHQL_REQUEST_ITEM_KIND).toBe('graphql');
    });
});
