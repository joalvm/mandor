import { describe, expect, it } from 'vitest';

import { fieldsOf } from '../../src/tree/fields-of.js';
import { readsOnlySchema, sagaSchema } from '../support/saga-schema.js';

const schema = sagaSchema();

describe('the children of one level of the tree', () => {
    it('lists the fields of a root with their arguments, notes and whether they are leaves', () => {
        const children = fieldsOf(schema, 'query', []);

        expect(children?.map((child) => ('name' in child ? child.name : child.typeName))).toEqual([
            'hero',
            'search',
            'droid',
            'stats',
            'version',
        ]);
        expect(children?.[0]).toEqual({
            kind: 'field',
            name: 'hero',
            typeLabel: 'Character',
            leaf: false,
            args: [
                { name: 'episode', typeLabel: 'Episode', required: false, defaultValue: 'NEWHOPE' },
            ],
            description: 'A hero of the saga.',
        });
        expect(children?.[4]).toEqual({
            kind: 'field',
            name: 'version',
            typeLabel: 'String',
            leaf: true,
            args: [],
            deprecation: 'Ask the server',
        });
    });

    it('lists the fields of an interface, then a fragment per type that implements it', () => {
        expect(fieldsOf(schema, 'query', [{ field: 'hero' }])).toEqual([
            { kind: 'field', name: 'id', typeLabel: 'ID!', leaf: true, args: [] },
            { kind: 'field', name: 'name', typeLabel: 'String!', leaf: true, args: [] },
            { kind: 'field', name: 'friends', typeLabel: '[Character]', leaf: false, args: [] },
            { kind: 'on', typeName: 'Human' },
            { kind: 'on', typeName: 'Droid' },
        ]);
    });

    it('lists only fragments for a union, and the fields of the type a fragment enters', () => {
        expect(fieldsOf(schema, 'query', [{ field: 'search' }])).toEqual([
            { kind: 'on', typeName: 'Human' },
            { kind: 'on', typeName: 'Droid' },
            { kind: 'on', typeName: 'Starship' },
        ]);
        expect(
            fieldsOf(schema, 'query', [{ field: 'search' }, { on: 'Starship' }])?.map((child) =>
                'name' in child ? child.name : child.typeName,
            ),
        ).toEqual(['id', 'name']);
    });

    it('has no children under a leaf', () => {
        expect(fieldsOf(schema, 'query', [{ field: 'version' }])).toEqual([]);
    });

    it('answers undefined for a path this schema no longer has', () => {
        expect(fieldsOf(schema, 'query', [{ field: 'gone' }])).toBeUndefined();
        expect(fieldsOf(readsOnlySchema(), 'mutation', [])).toBeUndefined();
    });
});
