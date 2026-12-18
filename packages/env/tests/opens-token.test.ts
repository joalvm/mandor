import { describe, expect, it } from 'vitest';

import { opensToken, stepsOverClose } from '../src/lib/opens-token.js';

describe('opensToken', () => {
    it('opens right after a fresh {{', () => {
        expect(opensToken('a{{', 3)).toBe(true);
    });

    it('does not open when the close is already there', () => {
        expect(opensToken('a{{}}', 3)).toBe(false);
    });

    it('does not open without {{ before the caret, or without a caret', () => {
        expect(opensToken('a{b', 3)).toBe(false);
        expect(opensToken('{{', 1)).toBe(false);
        expect(opensToken('{{', null)).toBe(false);
    });
});

describe('stepsOverClose', () => {
    it('steps over each brace of the close of the token being written', () => {
        expect(stepsOverClose('a{{term}}', 7)).toBe(true);
        expect(stepsOverClose('a{{term}}', 8)).toBe(true);
    });

    it('lets a brace through past the close, or outside any token', () => {
        expect(stepsOverClose('a{{term}}', 9)).toBe(false);
        expect(stepsOverClose('{{a}} }', 6)).toBe(false);
        expect(stepsOverClose('a}}', 1)).toBe(false);
    });

    it('lets a brace through where nothing waits to be stepped over, or without a caret', () => {
        expect(stepsOverClose('a{{term', 7)).toBe(false);
        expect(stepsOverClose('a{{term}}', null)).toBe(false);
    });
});
