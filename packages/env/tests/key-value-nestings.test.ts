import { jsonOfPairs } from '@mandor/validate';
import { describe, expect, it } from 'vitest';

import {
    KEY_VALUE_NESTING,
    KEY_VALUE_NESTINGS,
    nestingOf,
} from '../src/components/key-value-json/key-value-nestings.js';

describe('the styles an object is written in, in the key of a row', () => {
    it('are the three a reader knows, in the order the palette lists them', () => {
        expect(KEY_VALUE_NESTINGS).toEqual(['brackets', 'dots', 'json']);
        expect(Object.keys(KEY_VALUE_NESTING).sort()).toEqual([...KEY_VALUE_NESTINGS].sort());
    });

    it('show as their example the row the object { "a": { "b": 1 } } really becomes', () => {
        const text = '{ "a": { "b": 1 } }';

        for (const nesting of KEY_VALUE_NESTINGS) {
            const [key, value] = KEY_VALUE_NESTING[nesting].example.split('=');
            const written = jsonOfPairs(
                [{ description: '', enabled: true, key: key ?? '', value: value ?? '' }],
                { indent: '', nesting },
            );

            expect(JSON.parse(written)).toEqual(JSON.parse(text));
        }
    });

    it('are named by the word that was kept, and by nothing else', () => {
        expect(nestingOf('dots')).toBe('dots');
        expect(nestingOf('json')).toBe('json');
        expect(nestingOf('')).toBeUndefined();
        expect(nestingOf('Dots')).toBeUndefined();
    });
});
