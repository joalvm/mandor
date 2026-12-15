import { describe, expect, it } from 'vitest';

import { typesOf } from '../../src/instance-assist/schema-facts.js';
import {
    objectsOf,
    readSchema,
    recordOf,
    schemasAt,
    valueAt,
    type SchemaObject,
} from '../../src/instance-assist/schema-tree.js';

function rootOf(text: string): SchemaObject {
    const root = readSchema(text);

    if (root === undefined) {
        throw new Error('the test schema is no object');
    }

    return root;
}

function typesAt(text: string, path: (number | string)[]): string[] {
    return typesOf(schemasAt(rootOf(text), path));
}

describe('the schemas a path of a body reaches', () => {
    it('reads only a schema that is an object, and its keywords as they hold', () => {
        expect(readSchema('[1]')).toBeUndefined();
        expect(readSchema('{ "type": "string", }')).toEqual({ type: 'string' });
        expect(objectsOf([true, { type: 'null' }])).toEqual([{ type: 'null' }]);
        expect(objectsOf('no')).toEqual([]);
        expect(recordOf([1])).toEqual({});
    });

    it('walks a property by name, by pattern, or as any other', () => {
        const schema = JSON.stringify({
            additionalProperties: { type: 'boolean' },
            patternProperties: { '(': {}, '^x-': { type: 'number' } },
            properties: { a: { type: 'string' } },
        });

        expect(typesAt(schema, ['a'])).toEqual(['string']);
        expect(typesAt(schema, ['x-trace'])).toEqual(['number']);
        expect(typesAt(schema, ['b'])).toEqual(['boolean']);
        expect(typesAt('{}', ['b'])).toEqual([]);
    });

    /** The checker leaves the pattern out; the help of the editor reads the name as it does. */
    it('walks a name past a pattern no engine reads in time, as any other', () => {
        const schema = JSON.stringify({
            additionalProperties: { type: 'boolean' },
            patternProperties: { '^(a|aa){1,40}$': { type: 'number' } },
        });

        expect(typesAt(schema, ['aa'])).toEqual(['boolean']);
    });

    it('walks the items of a tuple, of draft-07 too, and the ones past it', () => {
        const tuple = JSON.stringify({
            items: { type: 'number' },
            prefixItems: [{ type: 'string' }],
        });
        const draft = JSON.stringify({
            additionalItems: { type: 'boolean' },
            items: [{ type: 'string' }],
        });

        expect(typesAt(tuple, [0])).toEqual(['string']);
        expect(typesAt(tuple, [1])).toEqual(['number']);
        expect(typesAt(draft, [0])).toEqual(['string']);
        expect(typesAt(draft, [3])).toEqual(['boolean']);
        expect(typesAt('{}', [0])).toEqual([]);
    });

    it('applies the subschemas and the references of the document, each once', () => {
        const schema = JSON.stringify({
            $defs: {
                '%ZZ': { type: 'array' },
                'a/b~c': { type: 'null' },
                named: { $anchor: 'named', type: 'integer' },
            },
            allOf: [true, { $ref: '#/$defs/a~1b~0c' }, { $ref: '#/prefixItems/0' }],
            anyOf: [{ $dynamicRef: '#tree' }, { $ref: '#/$defs/%ZZ' }, { $ref: 5 }],
            else: { $ref: 'other.json' },
            oneOf: [{ $ref: '#named' }, { $dynamicAnchor: 'tree', type: 'object' }],
            prefixItems: [{ type: 'string' }],
            then: { $ref: '#' },
        });

        expect(typesAt(schema, [])).toEqual(['null', 'string', 'object', 'array', 'integer']);
    });

    it('reads a value at a path, and nothing once the path leaves it', () => {
        expect(valueAt({ a: [1, { b: 2 }] }, ['a', 1, 'b'])).toBe(2);
        expect(valueAt(5, ['x'])).toBeUndefined();
    });
});
