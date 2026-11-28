import { getLocation } from 'jsonc-parser';
import { describe, expect, it } from 'vitest';

import { filterOf, nextAfter, replacedAt } from '../../src/schema-assist/schema-suggestion.js';
import { caret } from '../support/caret.js';

function replacedIn(written: string) {
    const { offset, text } = caret(written);

    return replacedAt(text, offset, getLocation(text, offset).previousNode);
}

describe('what a suggestion replaces', () => {
    it('takes a closed string whole and an open one up to the caret', () => {
        expect(replacedIn('{ "ab|c": 1 }')).toEqual({ from: 2, quoted: true, to: 7 });
        expect(replacedIn('{ "ab| }')).toEqual({ from: 2, quoted: true, to: 5 });
    });

    it('takes the bare word before the caret, or nothing', () => {
        expect(replacedIn('{ "a": tr| }')).toEqual({ from: 7, quoted: false, to: 9 });
        expect(replacedIn('{ "a": | }')).toEqual({ from: 7, quoted: false, to: 7 });
    });

    it('matches the typed letters behind the quote, and reads what follows past blanks', () => {
        expect(filterOf('type', { from: 0, quoted: true, to: 0 })).toBe('"type"');
        expect(filterOf('type', { from: 0, quoted: false, to: 0 })).toBe('type');
        expect(nextAfter('"a"   : 1', 3)).toBe(':');
        expect(nextAfter('"a"', 3)).toBe('');
    });
});
