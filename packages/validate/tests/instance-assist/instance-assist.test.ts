import { describe, expect, it } from 'vitest';

import {
    instanceHoverAt,
    instanceSuggestionsAt,
} from '../../src/instance-assist/instance-assist.js';
import type { SchemaSuggestion } from '../../src/schema-assist/schema-suggestion.js';
import { caret } from '../support/caret.js';

const SCHEMA = JSON.stringify({
    properties: {
        id: { description: 'Order id', type: 'number' },
        meta: { type: 'object' },
        status: { enum: ['new', 'paid'], title: 'Status' },
        tags: { items: { type: 'string' }, type: 'array' },
    },
    required: ['status'],
    type: 'object',
});

function suggestionsAt(written: string, schema = SCHEMA): SchemaSuggestion[] {
    const { offset, text } = caret(written);

    return instanceSuggestionsAt(schema, text, offset);
}

/** The labels in the order the editor shows them: by their sort text. */
function rankedAt(written: string): string[] {
    return suggestionsAt(written)
        .toSorted((a, b) => a.sort.localeCompare(b.sort))
        .map(({ label }) => label);
}

function suggestionOf(written: string, label: string): SchemaSuggestion | undefined {
    return suggestionsAt(written).find((each) => each.label === label);
}

function hoverAt(written: string, schema = SCHEMA) {
    const { offset, text } = caret(written);

    return instanceHoverAt(schema, text, offset);
}

describe('what the schema of a body offers', () => {
    it('offers nothing without a schema object, nor inside a template', () => {
        expect(suggestionsAt('{ | }', '[]')).toEqual([]);
        expect(suggestionsAt('{ "id": {{pe|dido}} }')).toEqual([]);
    });

    it('offers the properties an object lacks, the required first', () => {
        expect(rankedAt('{ | }')).toEqual(['status', 'id', 'meta', 'tags']);
        expect(rankedAt('{ "id": 1, | }')).toEqual(['status', 'meta', 'tags']);
        expect(rankedAt('{ "id": {{pedidoId}}, | }')).toEqual(['status', 'meta', 'tags']);
    });

    it('writes a property with the start of its value, and says what it is', () => {
        expect(suggestionOf('{ | }', 'id')).toEqual(
            expect.objectContaining({
                detail: 'number',
                insert: '"id": ${1:0}',
                kind: 'property',
                retrigger: false,
                said: 'Order id',
            }),
        );
        expect(suggestionOf('{ | }', 'status')).toEqual(
            expect.objectContaining({ insert: '"status": $1', retrigger: true, said: 'Status' }),
        );
        expect(suggestionOf('{ | "id": 1 }', 'status')?.insert).toBe('"status": $1,');
    });

    it('writes only the key over an existing colon, matched behind its quote', () => {
        expect(suggestionOf('{ "st|": 1 }', 'status')).toEqual(
            expect.objectContaining({ filter: '"status"', insert: '"status"', retrigger: false }),
        );
    });

    it('offers the values a value can take, or the shapes of its type', () => {
        expect(rankedAt('{ "status": | }')).toEqual(['"new"', '"paid"']);
        expect(suggestionOf('{ "status": | }', '"new"')).toEqual(
            expect.objectContaining({ detail: '', kind: 'value', said: 'Status' }),
        );
        expect(rankedAt('{ "meta": | }')).toEqual(['{}']);
        expect(rankedAt('{ "tags": [ | ] }')).toEqual(['""']);
        expect(rankedAt('{ "zzz": | }')).toEqual([]);
    });
});

describe('what the schema of a body says over a key', () => {
    it('says the type and the words of a key it describes', () => {
        expect(hoverAt('{ "i|d": 1 }')).toEqual({
            detail: 'number',
            from: 2,
            said: 'Order id',
            title: 'id',
            to: 6,
        });
    });

    it('says nothing over a key it does not know, a value, an empty object or no schema', () => {
        expect(hoverAt('{ "zz|z": 1 }')).toBeUndefined();
        expect(hoverAt('{ "id": 1| }')).toBeUndefined();
        expect(hoverAt('{ | }')).toBeUndefined();
        expect(hoverAt('{ "i|d": 1 }', '1')).toBeUndefined();
    });
});
