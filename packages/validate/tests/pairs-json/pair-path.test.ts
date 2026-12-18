import { describe, expect, it } from 'vitest';

import type { PairNesting } from '../../src/pairs-json/json-pair.js';
import { joinPath, splitKey } from '../../src/pairs-json/pair-path.js';

/** A key, the names it is made of, and whether it ends in the `[]` that says a list. */
const SPLITS: readonly [PairNesting, string, string[], boolean][] = [
    ['brackets', 'a', ['a'], false],
    ['brackets', 'a[b]', ['a', 'b'], false],
    ['brackets', 'a[b][c]', ['a', 'b', 'c'], false],
    ['brackets', 'a[0][b]', ['a', '0', 'b'], false],
    ['brackets', 'a[b][]', ['a', 'b'], true],
    ['brackets', 'a[0][]', ['a', '0'], true],
    ['brackets', 'a[b][c][]', ['a', 'b', 'c'], true],
    ['brackets', 'a[0][0][]', ['a', '0', '0'], true],
    ['brackets', 'a[]', ['a[]'], false],
    ['brackets', 'a[b][][]', ['a[b][][]'], false],
    ['brackets', 'a[][]', ['a[][]'], false],
    ['brackets', 'a[', ['a['], false],
    ['brackets', 'a[b', ['a[b'], false],
    ['brackets', '[b]', ['[b]'], false],
    ['brackets', 'a[]b', ['a[]b'], false],
    ['brackets', 'a[b]c', ['a[b]c'], false],
    ['brackets', 'a.b', ['a.b'], false],
    ['brackets', '', [''], false],
    ['brackets', 'a[{{b}}]', ['a[{{b}}]'], false],
    ['brackets', 'a[{{b}}][]', ['a[{{b}}][]'], false],
    ['brackets', '{{a}}[b]', ['{{a}}[b]'], false],
    ['dots', 'a.b', ['a', 'b'], false],
    ['dots', 'a.b.c', ['a', 'b', 'c'], false],
    ['dots', 'a.0.b', ['a', '0', 'b'], false],
    ['dots', 'a', ['a'], false],
    ['dots', '.a', ['.a'], false],
    ['dots', 'a.', ['a.'], false],
    ['dots', 'a..b', ['a..b'], false],
    ['dots', 'a[b]', ['a[b]'], false],
    ['dots', 'a[b][]', ['a[b][]'], false],
    ['dots', '{{a.b}}', ['{{a.b}}'], false],
    ['json', 'a[b]', ['a[b]'], false],
    ['json', 'a[b][]', ['a[b][]'], false],
    ['json', 'a.b', ['a.b'], false],
];

describe('the names a key is made of', () => {
    it.each(SPLITS)('in the style %s, %j is split as a path', (nesting, key, names, list) => {
        expect(splitKey(key, nesting)).toEqual({ list, names });
    });

    it.each(SPLITS)(
        'in the style %s, the path of %j makes the key again',
        (nesting, key, names, list) => {
            expect(joinPath(names, nesting, list)).toBe(key);
        },
    );

    it('writes a name that ends in its own brackets as the name it is, not as a list', () => {
        expect(joinPath(['a', 'b[]'], 'brackets', false)).toBe('a[b[]]');
        expect(splitKey('a[b[]]', 'brackets')).toEqual({ list: false, names: ['a[b[]]'] });
    });

    it('marks a list only when the path is inside a bracket, and only in the style brackets', () => {
        expect(joinPath(['a'], 'brackets', true)).toBe('a');
        expect(joinPath(['a', 'b'], 'dots', true)).toBe('a.b');
        expect(joinPath(['a[b]'], 'json', true)).toBe('a[b]');
    });
});
