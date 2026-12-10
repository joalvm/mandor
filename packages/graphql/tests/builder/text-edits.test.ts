import { describe, expect, it } from 'vitest';

import { applyTextEdits } from '../../src/builder/text-edits.js';

describe('applying edits to a text', () => {
    it('applies edits in any order, each at the offsets of the original text', () => {
        const edits = [
            { start: 0, end: 1, text: 'A' },
            { start: 4, end: 4, text: '!' },
            { start: 2, end: 3, text: '' },
        ];

        expect(applyTextEdits('abcd', edits)).toBe('Abd!');
        expect(applyTextEdits('abcd', [...edits].reverse())).toBe('Abd!');
    });

    it('gives the text back when there is nothing to apply', () => {
        expect(applyTextEdits('abcd', [])).toBe('abcd');
    });
});
