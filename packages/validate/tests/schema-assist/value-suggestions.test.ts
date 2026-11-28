import { describe, expect, it } from 'vitest';

import { objectAt, readSchemaDocument } from '../../src/schema-assist/schema-document.js';
import { keywordOf } from '../../src/schema-assist/schema-keywords.js';
import { valueSuggestions } from '../../src/schema-assist/value-suggestions.js';

function namesFor(keyword: string, rest: (string | number)[], text: string, typing = '') {
    const document = readSchemaDocument(text);
    const fact = keywordOf('2020-12', keyword);

    if (fact === undefined) {
        throw new Error(`no keyword ${keyword}`);
    }

    return valueSuggestions({
        document,
        keyword: fact,
        replaced: { from: 0, quoted: false, to: 0 },
        rest,
        schema: objectAt(document, []),
        typing,
    }).map(({ label }) => label);
}

describe('the values of one keyword', () => {
    it('counts the name under the caret as not written yet', () => {
        const text = '{"properties": {"a": {}, "b": {}}, "required": ["a"]}';

        expect(namesFor('required', [0], text, 'a')).toEqual(['a', 'b']);
        expect(namesFor('required', [], text)).toEqual([]);
    });

    it('asks a key of the map before naming what it depends on', () => {
        const text = '{"properties": {"a": {}}}';

        expect(namesFor('dependentRequired', [0, 0], text)).toEqual([]);
        expect(namesFor('type', [0], '{"type": ["null", "string"]}', 'string')).toContain('string');
    });
});
