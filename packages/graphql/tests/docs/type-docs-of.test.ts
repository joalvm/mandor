import { describe, expect, it } from 'vitest';

import { typeDocsOf } from '../../src/docs/type-docs-of.js';
import { sagaSchema } from '../support/saga-schema.js';

const schema = sagaSchema();

describe('the docs of one type', () => {
    it('describes an object with its fields, arguments and the interfaces it implements', () => {
        expect(typeDocsOf(schema, 'Human')).toEqual({
            name: 'Human',
            kind: 'object',
            fields: [
                { name: 'id', typeLabel: 'ID!', args: [] },
                { name: 'name', typeLabel: 'String!', args: [] },
                { name: 'friends', typeLabel: '[Character]', args: [] },
                {
                    name: 'height',
                    typeLabel: 'Float',
                    args: [
                        { name: 'unit', typeLabel: 'Unit', required: false, defaultValue: 'METER' },
                    ],
                },
            ],
            enumValues: [],
            possibleTypes: [],
            interfaces: ['Character'],
        });
    });

    it('describes an interface with the types that implement it', () => {
        const docs = typeDocsOf(schema, 'Character');

        expect(docs?.kind).toBe('interface');
        expect(docs?.description).toBe('Who acts in the saga.');
        expect(docs?.possibleTypes).toEqual(['Human', 'Droid']);
    });

    it('describes a union by its members, with no fields', () => {
        expect(typeDocsOf(schema, 'SearchResult')).toEqual({
            name: 'SearchResult',
            kind: 'union',
            fields: [],
            enumValues: [],
            possibleTypes: ['Human', 'Droid', 'Starship'],
            interfaces: [],
        });
    });

    it('describes an enum by its values, with their notes', () => {
        expect(typeDocsOf(schema, 'Episode')?.enumValues).toEqual([
            { name: 'NEWHOPE' },
            { name: 'EMPIRE', description: 'The empire strikes back.' },
            { name: 'JEDI', deprecation: 'Old' },
        ]);
        expect(typeDocsOf(schema, 'Episode')?.kind).toBe('enum');
    });

    it('describes an input by its fields, which take no arguments', () => {
        const docs = typeDocsOf(schema, 'SearchFilter');

        expect(docs?.kind).toBe('input');
        expect(docs?.fields).toEqual([
            { name: 'kind', typeLabel: 'String', args: [] },
            { name: 'flags', typeLabel: '[Boolean!]', args: [] },
            { name: 'old', typeLabel: 'Int', args: [], deprecation: 'Gone' },
        ]);
    });

    it('describes a scalar by its name alone', () => {
        expect(typeDocsOf(schema, 'Date')).toEqual({
            name: 'Date',
            kind: 'scalar',
            fields: [],
            enumValues: [],
            possibleTypes: [],
            interfaces: [],
        });
    });

    it('carries the description of a root and answers undefined for a type it does not have', () => {
        expect(typeDocsOf(schema, 'Query')?.description).toBe('The root of reads.');
        expect(typeDocsOf(schema, 'Nothing')).toBeUndefined();
    });
});
