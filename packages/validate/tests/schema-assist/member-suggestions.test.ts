import { describe, expect, it } from 'vitest';

import { memberSuggestions } from '../../src/schema-assist/member-suggestions.js';
import { objectAt, readSchemaDocument } from '../../src/schema-assist/schema-document.js';
import { keywordOf } from '../../src/schema-assist/schema-keywords.js';

describe('the keys of the map of one keyword', () => {
    it('offers a key again when it is the one the caret is typing', () => {
        const text = '{"properties": {"a": {}, "b": {}}, "dependentSchemas": {"a": {}}}';
        const keyword = keywordOf('2020-12', 'dependentSchemas');

        if (keyword === undefined) {
            throw new Error('no dependentSchemas');
        }

        const found = memberSuggestions({
            keyword,
            replaced: { from: 0, quoted: false, to: 0 },
            schema: objectAt(readSchemaDocument(text), []),
            text: '',
            typing: 'a',
        });

        expect(found.map(({ label }) => label)).toEqual(['a', 'b']);
    });
});
