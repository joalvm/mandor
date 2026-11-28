import { describe, expect, it } from 'vitest';

import {
    detailOf,
    keywordSuggestions,
    SNIPPETS,
} from '../../src/schema-assist/keyword-suggestions.js';
import { objectAt, readSchemaDocument } from '../../src/schema-assist/schema-document.js';
import { keywordOf } from '../../src/schema-assist/schema-keywords.js';

describe('the keywords of one schema object', () => {
    it('leaves out what is written, but not the key the caret is typing', () => {
        const text = '{"type": "object", "pro": 1}';
        const document = readSchemaDocument(text);
        const found = keywordSuggestions({
            dialect: '2020-12',
            replaced: { from: 19, quoted: true, to: 24 },
            schema: objectAt(document, []),
            text,
            typing: 'pro',
        });
        const labels = found.map(({ label }) => label);

        expect(labels).not.toContain('type');
        expect(labels).toContain('properties');
        expect(found.find(({ label }) => label === 'properties')?.insert).toBe('"properties"');
    });

    it('writes a value every kind of keyword can hold', () => {
        expect(Object.values(SNIPPETS).every((snippet) => snippet.length > 0)).toBe(true);
        expect(detailOf(keywordOf('2020-12', '$ref') ?? (undefined as never))).toBe('core');
    });
});
