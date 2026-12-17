import { describe, expect, it } from 'vitest';

import type { PairNesting } from '../../src/pairs-json/json-pair.js';
import { joinPath, splitKey } from '../../src/pairs-json/pair-path.js';

const SPLITS: readonly [PairNesting, string, string[]][] = [
    ['brackets', 'a', ['a']],
    ['brackets', 'a[b]', ['a', 'b']],
    ['brackets', 'a[b][c]', ['a', 'b', 'c']],
    ['brackets', 'a[0][b]', ['a', '0', 'b']],
    ['brackets', 'a[b][]', ['a', 'b[]']],
    ['brackets', 'a[]', ['a[]']],
    ['brackets', 'a[', ['a[']],
    ['brackets', 'a[b', ['a[b']],
    ['brackets', '[b]', ['[b]']],
    ['brackets', 'a[]b', ['a[]b']],
    ['brackets', 'a[b]c', ['a[b]c']],
    ['brackets', 'a.b', ['a.b']],
    ['brackets', '', ['']],
    ['brackets', 'a[{{b}}]', ['a[{{b}}]']],
    ['brackets', '{{a}}[b]', ['{{a}}[b]']],
    ['dots', 'a.b', ['a', 'b']],
    ['dots', 'a.b.c', ['a', 'b', 'c']],
    ['dots', 'a.0.b', ['a', '0', 'b']],
    ['dots', 'a', ['a']],
    ['dots', '.a', ['.a']],
    ['dots', 'a.', ['a.']],
    ['dots', 'a..b', ['a..b']],
    ['dots', 'a[b]', ['a[b]']],
    ['dots', '{{a.b}}', ['{{a.b}}']],
    ['json', 'a[b]', ['a[b]']],
    ['json', 'a.b', ['a.b']],
];

describe('the names a key is made of', () => {
    it.each(SPLITS)('in the style %s, %j is split as a path', (nesting, key, path) => {
        expect(splitKey(key, nesting)).toEqual(path);
    });

    it.each(SPLITS)('in the style %s, the path of %j makes the key again', (nesting, key, path) => {
        expect(joinPath(path, nesting)).toBe(key);
    });
});
