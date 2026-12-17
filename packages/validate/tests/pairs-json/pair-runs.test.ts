import { describe, expect, it } from 'vitest';

import { runsOf } from '../../src/pairs-json/pair-runs.js';

describe('the runs of items that stand together', () => {
    it('cuts where the key changes, and joins what is far apart only in the same run', () => {
        expect(runsOf(['a', 'a', 'b', 'a', 'a', 'a'], (item) => item)).toEqual([
            ['a', 'a'],
            ['b'],
            ['a', 'a', 'a'],
        ]);
    });

    it('is nothing for nothing, and takes a key of any kind', () => {
        expect(runsOf([], (item: string) => item)).toEqual([]);
        expect(runsOf([1, 3, 2, 4], (item) => item % 2 === 0)).toEqual([
            [1, 3],
            [2, 4],
        ]);
        expect(runsOf(['', ''], (item) => item)).toEqual([['', '']]);
    });
});
