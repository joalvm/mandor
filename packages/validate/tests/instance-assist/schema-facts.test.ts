import { describe, expect, it } from 'vitest';

import {
    choicesOf,
    detailOf,
    propertiesOf,
    requiredOf,
    saidOf,
    shapesOf,
    snippetText,
    typesOf,
    valueSnippetOf,
} from '../../src/instance-assist/schema-facts.js';

describe('what the schemas of one value say about it', () => {
    it('reads the types, one or a list, each once', () => {
        expect(typesOf([{ type: ['string', 'null'] }, { type: 'string' }, { type: 3 }])).toEqual([
            'string',
            'null',
        ]);
    });

    it('writes the type and the format beside a name', () => {
        expect(detailOf([{ format: 'email', type: 'string' }, { format: 'uri' }])).toBe(
            'string · email',
        );
        expect(detailOf([{ format: 'uri' }])).toBe('uri');
        expect(detailOf([{}])).toBe('');
    });

    it('says the description, or the title without one', () => {
        expect(saidOf([{ title: 'T' }, { description: 'D' }])).toBe('D');
        expect(saidOf([{ title: 'T' }])).toBe('T');
        expect(saidOf([{}])).toBe('');
    });

    it('offers the values named, then the ones the type admits, each once', () => {
        const named = { const: 'a', default: 'c', enum: ['b', 'a'], examples: ['d'] };

        expect(choicesOf([{ ...named, type: 'boolean' }])).toEqual([
            '"a"',
            '"b"',
            '"c"',
            '"d"',
            'true',
            'false',
        ]);
        expect(choicesOf([{ type: 'null' }])).toEqual(['null']);
        expect(choicesOf([{ type: 'string' }])).toEqual([]);
    });

    it('starts a value by its type, empty where its choices come next', () => {
        expect(valueSnippetOf([{ type: 'string' }])).toBe('"$1"');
        expect(valueSnippetOf([{ type: 'integer' }])).toBe('${1:0}');
        expect(valueSnippetOf([{ enum: [1] }])).toBe('$1');
        expect(valueSnippetOf([{ type: 'foo' }])).toBe('$1');
        expect(valueSnippetOf([{}])).toBe('$1');
    });

    it('offers the empty shapes of the types that have one', () => {
        expect(shapesOf([{ type: ['object', 'array', 'number'] }])).toEqual([
            { insert: '{$1}', label: '{}' },
            { insert: '[$1]', label: '[]' },
        ]);
    });

    it('lists the declared and the required names', () => {
        const declared = [{ properties: { a: {}, b: {} } }, { properties: { a: {} } }, {}];

        expect(propertiesOf(declared)).toEqual(['a', 'b']);
        expect(requiredOf([{ required: ['a', 1] }, {}])).toEqual(new Set(['a']));
    });

    it('writes a text into a snippet as it is', () => {
        expect(snippetText('a$b}c\\')).toBe('a\\$b\\}c\\\\');
    });
});
