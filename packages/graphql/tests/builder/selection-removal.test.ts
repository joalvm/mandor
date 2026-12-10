import { describe, expect, it } from 'vitest';

import { operationRemoval, selectionRemoval } from '../../src/builder/selection-removal.js';
import { applyTextEdits } from '../../src/builder/text-edits.js';
import { lines } from '../support/builder-text.js';

function cut(text: string, removed: string): string {
    const start = text.indexOf(removed);
    const edit = selectionRemoval(text, { start, end: start + removed.length });

    return applyTextEdits(text, [edit]);
}

describe('taking a selection out', () => {
    it('takes its whole lines when it has them to itself, the last one too', () => {
        expect(
            cut(lines('{', '  a', '  b {', '    c', '  }', '}'), lines('b {', '    c', '  }')),
        ).toBe(lines('{', '  a', '}'));
        expect(cut(lines('{', '  a', '  b'), 'b')).toBe(lines('{', '  a', ''));
    });

    it('takes the blank after it when a brace or the start of its line comes before', () => {
        expect(cut('{ a, b }', 'a')).toBe('{ b }');
        expect(cut(lines('{', '  a b', '}'), 'a')).toBe(lines('{', '  b', '}'));
    });

    it('takes the blank before it otherwise', () => {
        expect(cut('{ a, b }', 'b')).toBe('{ a }');
    });
});

describe('taking an operation out', () => {
    it('takes the blank before it, or after it when it comes first', () => {
        const text = lines('query A { a }', '', 'query B { b }', '');

        expect(applyTextEdits(text, [operationRemoval(text, { start: 15, end: 28 })])).toBe(
            lines('query A { a }', ''),
        );
        expect(applyTextEdits(text, [operationRemoval(text, { start: 0, end: 13 })])).toBe(
            lines('query B { b }', ''),
        );
    });
});
