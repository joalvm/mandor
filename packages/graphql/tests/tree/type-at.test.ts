import { describe, expect, it } from 'vitest';

import { fieldAt, typeAt } from '../../src/tree/type-at.js';
import { readsOnlySchema, sagaSchema } from '../support/saga-schema.js';

const schema = sagaSchema();

describe('the type a path lands on', () => {
    it('starts at the root of the operation', () => {
        expect(typeAt(schema, 'query', [])?.name).toBe('Query');
        expect(typeAt(schema, 'subscription', [])?.name).toBe('Subscription');
    });

    it('follows fields down to the named type under lists and non-nulls', () => {
        expect(typeAt(schema, 'query', [{ field: 'search' }])?.name).toBe('SearchResult');
        expect(typeAt(schema, 'query', [{ field: 'hero' }, { field: 'friends' }])?.name).toBe(
            'Character',
        );
    });

    it('enters a concrete type of an interface or a union', () => {
        expect(typeAt(schema, 'query', [{ field: 'hero' }, { on: 'Droid' }])?.name).toBe('Droid');
        expect(typeAt(schema, 'query', [{ field: 'search' }, { on: 'Starship' }])?.name).toBe(
            'Starship',
        );
    });

    it('loses the way when the schema has no such step', () => {
        expect(typeAt(readsOnlySchema(), 'mutation', [])).toBeUndefined();
        expect(typeAt(schema, 'query', [{ field: 'nothing' }, { field: 'id' }])).toBeUndefined();
        expect(typeAt(schema, 'query', [{ field: 'version' }, { field: 'id' }])).toBeUndefined();
        expect(typeAt(schema, 'query', [{ field: 'droid' }, { on: 'Droid' }])).toBeUndefined();
        expect(typeAt(schema, 'query', [{ field: 'hero' }, { on: 'Starship' }])).toBeUndefined();
        expect(typeAt(schema, 'query', [{ field: 'hero' }, { on: 'Nowhere' }])).toBeUndefined();
        expect(typeAt(schema, 'query', [{ field: 'hero' }, { on: 'Character' }])).toBeUndefined();
    });
});

describe('the field a path ends in', () => {
    it('splits the path into the steps above the field, its name and its definition', () => {
        const at = fieldAt(schema, 'query', [
            { field: 'hero' },
            { on: 'Human' },
            { field: 'height' },
        ]);

        expect(at?.parents).toEqual([{ field: 'hero' }, { on: 'Human' }]);
        expect(at?.name).toBe('height');
        expect(at?.field.args.map(({ name }) => name)).toEqual(['unit']);
    });

    it('has no field to give for the root, a fragment or a path the schema lost', () => {
        expect(fieldAt(schema, 'query', [])).toBeUndefined();
        expect(fieldAt(schema, 'query', [{ field: 'hero' }, { on: 'Droid' }])).toBeUndefined();
        expect(fieldAt(schema, 'query', [{ field: 'gone' }, { field: 'id' }])).toBeUndefined();
        expect(fieldAt(schema, 'query', [{ field: 'hero' }, { field: 'gone' }])).toBeUndefined();
    });
});
