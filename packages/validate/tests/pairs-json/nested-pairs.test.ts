import { describe, expect, it } from 'vitest';

import { nestedPairs } from '../../src/index.js';
import { pair } from '../support/pair-rows.js';

describe('whether a row sits inside an object', () => {
    it('is not so for rows that are plain names', () => {
        expect(nestedPairs([pair('a', '1'), pair('page', '2')], 'brackets')).toBe(false);
        expect(nestedPairs([pair('a.b', '1')], 'brackets')).toBe(false);
        expect(nestedPairs([pair('tag[]', 'x')], 'brackets')).toBe(false);
    });

    it('is so for a key that nests, whichever style the rows are shown in', () => {
        expect(nestedPairs([pair('a[b]', '1')], 'brackets')).toBe(true);
        expect(nestedPairs([pair('a[b]', '1')], 'json')).toBe(true);
        expect(nestedPairs([pair('a[b]', '1')], 'dots')).toBe(true);
        expect(nestedPairs([pair('u[r][]', '1', { enabled: false })], 'json')).toBe(true);
    });

    it('is so for a key that nests in the style the rows are shown in', () => {
        expect(nestedPairs([pair('a.b', '1')], 'dots')).toBe(true);
    });

    it('is so for a value that is an object', () => {
        expect(nestedPairs([pair('a', '{"b":1}')], 'json')).toBe(true);
        expect(nestedPairs([pair('a', '[{"b":1}]')], 'brackets')).toBe(true);
        expect(nestedPairs([pair('a', '{"b": 1}')], 'json')).toBe(false);
    });
});
