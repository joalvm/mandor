import { describe, expect, it } from 'vitest';

import { entryOf, isShownPair, nameAt, runName } from '../../src/pairs-json/pair-entry.js';
import { pair } from '../support/pair-rows.js';

const BRACKETS = { indent: '  ', nesting: 'brackets' } as const;
const JSON_STYLE = { indent: '  ', nesting: 'json' } as const;

describe('a row about to be written', () => {
    it('carries the names its key is made of', () => {
        expect(entryOf(pair('a[b]', '1'), BRACKETS).path).toEqual(['a', 'b']);
        expect(entryOf(pair('a[b]', '1'), JSON_STYLE).path).toEqual(['a[b]']);
        expect(entryOf(pair('a[b][]', '1'), BRACKETS)).toMatchObject({
            list: true,
            path: ['a', 'b'],
        });
        expect(entryOf(pair('a[b]', '1'), BRACKETS).list).toBe(false);
        expect(entryOf(pair('a[b][]', '1'), JSON_STYLE)).toMatchObject({
            list: false,
            path: ['a[b][]'],
        });
        expect(nameAt(entryOf(pair('a[b][c]'), BRACKETS), 1)).toBe('b');
        expect(nameAt(entryOf(pair('a'), BRACKETS), 3)).toBe('');
        expect(runName([entryOf(pair('a[b]'), BRACKETS), entryOf(pair('a[c]'), BRACKETS)], 0)).toBe(
            'a',
        );
        expect(runName([], 0)).toBe('');
    });

    it('is shown as an object only in the style json, and when the row is not typed as a string', () => {
        const object = pair('a', '{"b":1}');

        expect(entryOf(object, JSON_STYLE).opaque).toBe(true);
        expect(entryOf({ ...object, quoted: true }, JSON_STYLE).opaque).toBe(false);
        expect(entryOf({ ...object, quoted: false }, JSON_STYLE).opaque).toBe(true);
        expect(entryOf(object, BRACKETS).opaque).toBe(false);
        expect(entryOf(pair('a', '[1,2]'), JSON_STYLE).opaque).toBe(false);
    });

    it('is not shown when it is the row half written', () => {
        expect(isShownPair(pair('', ''))).toBe(false);
        expect(isShownPair(pair('a', ''))).toBe(true);
        expect(isShownPair(pair('', 'v'))).toBe(true);
        expect(isShownPair(pair('', '', { description: 'x' }))).toBe(true);
        expect(isShownPair(pair('', '', { enabled: false }))).toBe(false);
    });
});
