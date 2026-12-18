import type { RequestLine } from '@mandor/schema';
import { describe, expect, it } from 'vitest';

import {
    sameJsonPairs,
    shownPairsOf,
    writtenPairsOf,
} from '../src/components/key-value-json/key-value-json-pairs.js';

const LINES: readonly RequestLine[] = [
    { enabled: true, key: 'a', value: '1' },
    { description: 'uno\r\ndos', enabled: false, key: 'b', meta: { type: 'string' }, value: '2' },
    { enabled: true, key: '', value: '' },
];

describe('the rows of a table as the text of the JSON view says them', () => {
    it('writes every row, the type string as quoted and a missing description as none', () => {
        expect(writtenPairsOf(LINES)).toEqual([
            { description: '', enabled: true, key: 'a', quoted: false, value: '1' },
            { description: 'uno\r\ndos', enabled: false, key: 'b', quoted: true, value: '2' },
            { description: '', enabled: true, key: '', quoted: false, value: '' },
        ]);
    });

    it('shows what a reader gives back: no half-written row, every break a newline', () => {
        expect(shownPairsOf(LINES)).toEqual([
            { description: '', enabled: true, key: 'a', value: '1' },
            { description: 'uno\ndos', enabled: false, key: 'b', value: '2' },
        ]);
    });

    it('tells the same rows by key, value, switch and description, and nothing else', () => {
        const rows = shownPairsOf(LINES);

        expect(sameJsonPairs(rows, shownPairsOf(LINES))).toBe(true);
        expect(sameJsonPairs(rows, rows.slice(0, 1))).toBe(false);
        expect(
            sameJsonPairs(
                rows,
                rows.map((row, index) => (index === 1 ? { ...row, key: 'c' } : row)),
            ),
        ).toBe(false);
        expect(
            sameJsonPairs([{ description: '', enabled: true, key: 'a', value: '1' }], rows),
        ).toBe(false);
    });

    it('tells a row that is off from one that is on, and a description from none', () => {
        const base = { description: '', enabled: true, key: 'a', value: '1' };

        expect(sameJsonPairs([base], [{ ...base, enabled: false }])).toBe(false);
        expect(sameJsonPairs([base], [{ ...base, description: 'x' }])).toBe(false);
        expect(sameJsonPairs([base], [{ ...base, value: '2' }])).toBe(false);
        expect(sameJsonPairs([base], [{ ...base }])).toBe(true);
    });
});
