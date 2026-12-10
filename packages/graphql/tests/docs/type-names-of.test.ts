import { describe, expect, it } from 'vitest';

import { typeNamesOf } from '../../src/docs/type-names-of.js';
import { sagaSchema } from '../support/saga-schema.js';

describe('the names of the types of a schema', () => {
    it('lists them in order, without the types of introspection', () => {
        expect(typeNamesOf(sagaSchema())).toEqual([
            'Boolean',
            'Character',
            'Date',
            'Droid',
            'Episode',
            'Float',
            'Human',
            'ID',
            'Int',
            'Mutation',
            'Query',
            'Review',
            'SearchFilter',
            'SearchResult',
            'Starship',
            'Stats',
            'String',
            'Subscription',
            'Unit',
        ]);
    });
});
