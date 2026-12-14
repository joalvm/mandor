import { describe, expect, it } from 'vitest';

import { withoutByteOrderMark } from '../../src/format/without-byte-order-mark.js';

describe('a file read without the mark in front of its text', () => {
    it('takes the byte order mark off and keeps the path and the rest of the text', () => {
        expect(withoutByteOrderMark({ path: 'a.json', text: '\uFEFF{"a":1}' })).toEqual({
            path: 'a.json',
            text: '{"a":1}',
        });
    });

    it('takes only the first mark: a mark inside the text is the text', () => {
        expect(withoutByteOrderMark({ path: 'a.txt', text: '\uFEFFa\uFEFFb' }).text).toBe(
            'a\uFEFFb',
        );
    });

    it('hands back the same file when there is no mark', () => {
        const file = { path: 'a.json', text: '{"a":1}' };

        expect(withoutByteOrderMark(file)).toBe(file);
    });
});
