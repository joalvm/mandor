import { describe, expect, it } from 'vitest';

import { decodedEscapes, literalEscapes } from '../../src/index.js';

describe('the escapes written in a text', () => {
    it('spells a literal text so no part of it reads as an escape', () => {
        expect(literalEscapes('a%2Fb %41 100% %ZZ+')).toBe('a%252Fb %2541 100% %ZZ+');
    });

    it('reads the escapes a run at a time, and leaves what is no text', () => {
        expect(decodedEscapes('a%2Fb+%C3%A9 100% %ZZ %FF')).toBe('a/b+é 100% %ZZ %FF');
    });
});
