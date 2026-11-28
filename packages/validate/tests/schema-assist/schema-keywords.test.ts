import { describe, expect, it } from 'vitest';

import { keywordOf, keywordsOf } from '../../src/schema-assist/schema-keywords.js';

describe('the keywords of each dialect', () => {
    it('holds every keyword of the vocabularies of 2020-12, each once', () => {
        const names = keywordsOf('2020-12').map(({ name }) => name);

        expect(new Set(names).size).toBe(names.length);
        expect(names).toHaveLength(57);
        expect(names).toEqual(
            expect.arrayContaining([
                '$vocabulary',
                '$dynamicAnchor',
                'dependentSchemas',
                'maxContains',
                'contentSchema',
                'deprecated',
            ]),
        );
    });

    it('holds the keywords of draft-07, with its own names for definitions and dependencies', () => {
        const names = keywordsOf('draft-07').map(({ name }) => name);

        expect(new Set(names).size).toBe(names.length);
        expect(names).toEqual(
            expect.arrayContaining(['definitions', 'dependencies', 'additionalItems']),
        );
        expect(names).not.toContain('$defs');
        expect(names).not.toContain('unevaluatedProperties');
    });

    it('finds one keyword by its name, and says its own words where a dialect reads it apart', () => {
        expect(keywordOf('2020-12', 'items')).toMatchObject({ doc: 'items', value: 'schema' });
        expect(keywordOf('draft-07', 'items')).toMatchObject({
            doc: 'itemsDraft07',
            value: 'schemaOrList',
        });
        expect(keywordOf('2020-12', 'x-owner')).toBeUndefined();
    });
});
