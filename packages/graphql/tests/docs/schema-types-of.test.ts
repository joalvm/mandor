import { buildSchema } from 'graphql';
import { describe, expect, it } from 'vitest';

import { schemaTypesOf } from '../../src/docs/schema-types-of.js';
import { sagaSchema } from '../support/saga-schema.js';

describe('every type of a schema', () => {
    it('leaves out the roots and the types of introspection, in the order of the schema', () => {
        const schema = sagaSchema();
        const roots = new Set(['Query', 'Mutation', 'Subscription']);

        expect(schemaTypesOf(schema).map(({ name }) => name)).toEqual(
            Object.keys(schema.getTypeMap()).filter(
                (name) => !roots.has(name) && !name.startsWith('__'),
            ),
        );
    });

    it('names the kind of each type', () => {
        const types = schemaTypesOf(sagaSchema());

        expect(types).toContainEqual({ name: 'Character', kind: 'interface' });
        expect(types).toContainEqual({ name: 'Human', kind: 'object' });
        expect(types).toContainEqual({ name: 'SearchResult', kind: 'union' });
        expect(types).toContainEqual({ name: 'Episode', kind: 'enum' });
        expect(types).toContainEqual({ name: 'SearchFilter', kind: 'input' });
        expect(types).toContainEqual({ name: 'String', kind: 'scalar' });
    });

    it('leaves out a root by what it is, not by its name', () => {
        const names = schemaTypesOf(
            buildSchema('schema { query: Root } type Root { q: Query } type Query { id: ID }'),
        ).map(({ name }) => name);

        expect(names).toContain('Query');
        expect(names).not.toContain('Root');
    });
});
