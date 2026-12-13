import { describe, expect, it } from 'vitest';

import { rootsOf } from '../../src/docs/roots-of.js';
import { readsOnlySchema, sagaSchema } from '../support/saga-schema.js';

describe('the roots of a schema', () => {
    it('lists reads, writes and subscriptions with the type each starts from', () => {
        expect(rootsOf(sagaSchema())).toEqual([
            { operation: 'query', typeName: 'Query' },
            { operation: 'mutation', typeName: 'Mutation' },
            { operation: 'subscription', typeName: 'Subscription' },
        ]);
    });

    it('lists only the roots the schema has', () => {
        expect(rootsOf(readsOnlySchema())).toEqual([{ operation: 'query', typeName: 'Query' }]);
    });
});
