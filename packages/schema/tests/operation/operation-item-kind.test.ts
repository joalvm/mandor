import { describe, expect, it } from 'vitest';

import { collectionItemEnvelopeSchema } from '../../src/collection/collection-item-envelope-schema.js';
import { slugSchema } from '../../src/fields/slug-schema.js';
import { OPERATION_ITEM_KIND } from '../../src/operation/operation-item-kind.js';

describe('OPERATION_ITEM_KIND', () => {
    it('is what a GraphQL operation calls itself in the envelope', () => {
        expect(OPERATION_ITEM_KIND).toBe('operation');
    });

    it('is a kind the envelope of the collection accepts', () => {
        expect(slugSchema.safeParse(OPERATION_ITEM_KIND).success).toBe(true);
        expect(
            collectionItemEnvelopeSchema.safeParse({ kind: OPERATION_ITEM_KIND, name: 'Pedidos' })
                .success,
        ).toBe(true);
    });
});
