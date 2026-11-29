import { describe, expect, it } from 'vitest';

import { schemaHoverAt, schemaSuggestionsAt } from '../../src/schema-assist/schema-assist.js';
import type { SchemaSuggestion } from '../../src/schema-assist/schema-suggestion.js';
import { caret } from '../support/caret.js';

function suggestionsAt(written: string): SchemaSuggestion[] {
    const { offset, text } = caret(written);

    return schemaSuggestionsAt(text, offset);
}

function labelsAt(written: string): string[] {
    return suggestionsAt(written).map(({ label }) => label);
}

/** The labels in the order the editor shows them: by their sort text. */
function rankedAt(written: string): string[] {
    return suggestionsAt(written)
        .toSorted((a, b) => a.sort.localeCompare(b.sort))
        .map(({ label }) => label);
}

function hoverAt(written: string) {
    const { offset, text } = caret(written);

    return schemaHoverAt(text, offset);
}

describe('the keywords a schema object is offered', () => {
    it('offers every keyword of 2020-12 in an empty schema, with its vocabulary', () => {
        const found = suggestionsAt('{ | }');
        const labels = found.map(({ label }) => label);

        expect(labels).toContain('prefixItems');
        expect(labels).toContain('$dynamicRef');
        expect(labels).toContain('unevaluatedProperties');
        expect(labels).not.toContain('definitions');
        expect(found.find(({ label }) => label === 'minLength')).toMatchObject({
            detail: 'validation · string',
            doc: { group: 'keyword', name: 'minLength' },
            insert: '"minLength": ${1:0}',
            kind: 'keyword',
        });
        expect(found.find(({ label }) => label === 'title')?.detail).toBe('meta-data');
    });

    /** The editor inserts a snippet, where a `$` before letters names a variable: written bare, the keyword comes out empty. */
    it('writes a keyword the core names with a dollar as it is named', () => {
        const found = suggestionsAt('{ | }');

        expect(found.find(({ label }) => label === '$comment')?.insert).toBe('"\\$comment": "$1"');
        expect(found.find(({ label }) => label === '$ref')?.insert).toBe('"\\$ref": "$1"');
    });

    it('offers the keywords of draft-07 when the document names it', () => {
        const labels = labelsAt('{ "$schema": "http://json-schema.org/draft-07/schema#", | }');

        expect(labels).toContain('definitions');
        expect(labels).toContain('additionalItems');
        expect(labels).not.toContain('prefixItems');
        expect(labels).not.toContain('$schema');
    });

    it('ranks first what the declared type reads, then what any schema reads', () => {
        const ranked = rankedAt('{ "type": "string", | }');

        expect(ranked.slice(0, 6)).toEqual([
            'maxLength',
            'minLength',
            'pattern',
            'format',
            'contentEncoding',
            'contentMediaType',
        ]);
        expect(ranked.indexOf('title')).toBeLessThan(ranked.indexOf('minItems'));
        expect(ranked).not.toContain('type');
    });

    it('reads the type off a keyword already written when none is declared', () => {
        expect(rankedAt('{ "minItems": 1, | }').slice(0, 2)).toEqual(['prefixItems', 'items']);
    });

    it('treats an integer as the number it is', () => {
        expect(rankedAt('{ "type": ["integer", "null"], | }')[0]).toBe('multipleOf');
    });

    it('finds the schema inside every applicator, however deep', () => {
        const nested = [
            '{ "properties": { "a": { | } } }',
            '{ "items": { | } }',
            '{ "allOf": [ {}, { | } ] }',
            '{ "$defs": { "a": { "not": { | } } } }',
            '{ "if": {}, "then": { | } }',
            '{ "patternProperties": { "^x": { | } } }',
        ];

        for (const written of nested) {
            expect(labelsAt(written), written).toContain('type');
        }
    });

    it('offers nothing inside data, nor under a key the standard does not know', () => {
        expect(labelsAt('{ "enum": [ { | } ] }')).toEqual([]);
        expect(labelsAt('{ "default": { | } }')).toEqual([]);
        expect(labelsAt('{ "x-owner": { | } }')).toEqual([]);
        expect(labelsAt('{ "properties": { | } }')).toEqual([]);
    });

    it('writes only the key over an existing colon, and a comma before the next key', () => {
        expect(suggestionsAt('{ "mi|": 1 }')[0]?.insert).toMatch(/^"[^"]+"$/);
        expect(
            suggestionsAt('{ | "type": "string" }').find(({ label }) => label === 'title')?.insert,
        ).toBe('"title": "$1",');
    });

    it('replaces the whole key under the caret, and only up to the caret in an open one', () => {
        const closed = caret('{ "mi|n" }');
        const [first] = schemaSuggestionsAt(closed.text, closed.offset);

        expect(first).toMatchObject({ filter: `"${first?.label ?? ''}"`, from: 2, to: 7 });

        const open = suggestionsAt('{ "mi| }')[0];

        expect(open).toMatchObject({ from: 2, to: 5 });
    });

    it('opens the list again after a keyword whose value has its own choices', () => {
        const found = suggestionsAt('{ | }');

        expect(found.find(({ label }) => label === 'format')?.retrigger).toBe(true);
        expect(found.find(({ label }) => label === 'title')?.retrigger).toBe(false);
    });
});

describe('the values a keyword is offered', () => {
    it('offers the seven types, and those not listed yet in a list of them', () => {
        expect(labelsAt('{ "type": "|" }')).toHaveLength(7);
        expect(labelsAt('{ "type": ["string", "|"] }')).not.toContain('string');
        expect(labelsAt('{ "type": ["string", "|"] }')).toContain('null');
        expect(labelsAt('{ "type": [[|]] }')).toEqual([]);
    });

    it('offers the formats of the dialect, quoted, over a bare word too', () => {
        const formats = suggestionsAt('{ "format": da| }');

        expect(formats.map(({ label }) => label)).toContain('uuid');
        expect(formats[0]).toMatchObject({ doc: { group: 'format' }, insert: '"date-time"' });
        expect(
            labelsAt('{ "$schema": "http://json-schema.org/draft-07/schema#", "format": "|" }'),
        ).not.toContain('uuid');
    });

    it('offers encodings, media types, dialects and flags', () => {
        expect(labelsAt('{ "contentEncoding": "|" }')).toContain('base64url');
        expect(labelsAt('{ "contentMediaType": "|" }')).toContain('application/json');
        expect(suggestionsAt('{ "$schema": "|" }')[1]).toMatchObject({
            doc: { group: 'dialect', name: 'draft-07' },
        });
        expect(labelsAt('{ "uniqueItems": | }')).toEqual(['true', 'false']);
        expect(labelsAt('{ "format": [|] }')).toEqual([]);
    });

    it('offers what a reference can reach in the document itself', () => {
        expect(
            labelsAt('{ "$defs": { "a/b": { "$anchor": "top" } }, "items": { "$ref": "|" } }'),
        ).toEqual(['#', '#/$defs/a~1b', '#top']);
        expect(
            labelsAt(
                '{ "$schema": "http://json-schema.org/draft-07/schema", "definitions": { "x": {} }, "$ref": "|" }',
            ),
        ).toEqual(['#', '#/definitions/x']);
        expect(labelsAt('{ "$dynamicAnchor": "node", "$dynamicRef": "|" }')).toEqual(['#node']);
    });

    /** A value is written as a snippet too: the `$` of a name the writer chose would come out a variable. */
    it('writes a reference and a name with a dollar in them as they stand', () => {
        expect(
            suggestionsAt('{ "$defs": { "$a}b": {} }, "$ref": "|" }').find(
                ({ label }) => label === '#/$defs/$a}b',
            )?.insert,
        ).toBe(String.raw`"#/\$defs/\$a\}b"`);
        expect(suggestionsAt('{ "properties": { "$id": {} }, "required": ["|"] }')[0]?.insert).toBe(
            '"\\$id"',
        );
    });

    it('offers the declared properties a list of names does not name yet', () => {
        const written = '{ "properties": { "a": {}, "b": {}, "c": {} }, "required": ["a", "|"] }';

        expect(labelsAt(written)).toEqual(['b', 'c']);
        expect(suggestionsAt(written)[0]?.kind).toBe('property');
        expect(
            labelsAt('{ "properties": { "a": {}, "b": {} }, "dependentRequired": { "a": ["|"] } }'),
        ).toEqual(['b']);
        expect(labelsAt('{ "properties": { "a": {} }, "dependentRequired": { "a": | } }')).toEqual(
            [],
        );
        // Properties written as a list declare no name a writer could be offered.
        expect(labelsAt('{ "properties": ["a"], "required": ["|"] }')).toEqual([]);
    });

    it('reads a draft-07 dependency as a schema or as a list of names', () => {
        const draft = '"$schema": "http://json-schema.org/draft-07/schema#"';

        expect(
            labelsAt(
                `{ ${draft}, "properties": { "a": {}, "b": {} }, "dependencies": { "a": ["|"] } }`,
            ),
        ).toEqual(['b']);
        expect(labelsAt(`{ ${draft}, "dependencies": { "a": { | } } }`)).toContain('type');
        expect(labelsAt(`{ ${draft}, "items": [ { | } ] }`)).toContain('type');
    });

    it('offers nothing for the value of a keyword without a closed set, nor for a schema', () => {
        expect(labelsAt('{ "title": "|" }')).toEqual([]);
        expect(labelsAt('{ "items": | }')).toEqual([]);
        expect(labelsAt('{ "x-owner": "|" }')).toEqual([]);
    });
});

describe('the keys a map of a keyword is offered', () => {
    it('offers a property required names before it is declared', () => {
        const found = suggestionsAt(
            '{ "required": ["id", "name"], "properties": { "id": {}, | } }',
        );

        expect(found.map(({ label }) => label)).toEqual(['name']);
        expect(found[0]?.insert).toBe('"name": {$1}');
    });

    it('offers the declared properties a dependency map can speak of', () => {
        const schema = '"properties": { "a": {}, "b": {} }';

        expect(labelsAt(`{ ${schema}, "dependentSchemas": { "a": {}, | } }`)).toEqual(['b']);
        expect(suggestionsAt(`{ ${schema}, "dependentRequired": { | } }`)[0]?.insert).toBe(
            '"a": ["$1"]',
        );
        expect(suggestionsAt(`{ ${schema}, "dependentRequired": { "|": [] } }`)[0]?.insert).toBe(
            '"a"',
        );
    });

    it('offers the vocabularies of 2020-12 and a comma before the next key', () => {
        const found = suggestionsAt('{ "$vocabulary": { | "x": true } }');

        expect(found).toHaveLength(8);
        expect(found[0]?.insert).toBe(
            '"https://json-schema.org/draft/2020-12/vocab/core": ${1|true,false|},',
        );
    });

    /** A key of the map is the writer's own name, written into the snippet like any member. */
    it('writes a property named with a dollar as it is named', () => {
        expect(suggestionsAt('{ "required": ["$id"], "properties": { | } }')[0]?.insert).toBe(
            '"\\$id": {$1}',
        );
    });

    it('offers nothing inside a map whose values are data, nor deeper in one', () => {
        expect(labelsAt('{ "patternProperties": { | } }')).toEqual([]);
        expect(labelsAt('{ "dependentRequired": { "a": { | } } }')).toEqual([]);
    });
});

describe('what is said over a word of the standard', () => {
    it('says a keyword by its words, its vocabulary and what it reads', () => {
        expect(hoverAt('{ "minLe|ngth": 1 }')).toEqual({
            detail: 'validation · string',
            doc: { group: 'keyword', name: 'minLength' },
            from: 2,
            title: 'minLength',
            to: 13,
        });
        expect(
            hoverAt('{ "$schema": "http://json-schema.org/draft-07/schema#", "it|ems": {} }')?.doc,
        ).toEqual({ group: 'keyword', name: 'itemsDraft07' });
    });

    it('says a value of a closed set: a type, a format, an encoding, a dialect', () => {
        expect(hoverAt('{ "type": "str|ing" }')?.doc).toEqual({ group: 'type', name: 'string' });
        expect(hoverAt('{ "format": "em|ail" }')?.doc).toEqual({ group: 'format', name: 'email' });
        expect(hoverAt('{ "contentEncoding": "base|64" }')?.doc).toEqual({
            group: 'encoding',
            name: 'base64',
        });
        expect(hoverAt('{ "$schema": "http://json-schema.org/draft-07/sc|hema" }')?.doc).toEqual({
            group: 'dialect',
            name: 'draft-07',
        });
    });

    it('says nothing over a word of the writer, data, or outside a string', () => {
        expect(hoverAt('{ "x-ow|ner": 1 }')).toBeUndefined();
        expect(hoverAt('{ "format": "my-fo|rmat" }')).toBeUndefined();
        expect(hoverAt('{ "$schema": "https://example.com/my|-dialect" }')).toBeUndefined();
        expect(hoverAt('{ "title": "minLe|ngth" }')).toBeUndefined();
        expect(hoverAt('{ "enum": [{ "ty|pe": 1 }] }')).toBeUndefined();
        expect(hoverAt('{ "minLength": 1| }')).toBeUndefined();
        expect(hoverAt('{ "properties": { "a": "str|ing" } }')).toBeUndefined();
    });
});
