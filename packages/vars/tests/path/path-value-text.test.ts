import { describe, expect, it } from 'vitest';

import { encodePathValue } from '../../src/index.js';

describe('the value of a path parameter as it is sent', () => {
    it('keeps an escape written in it, and encodes the rest to sit in one segment', () => {
        expect(encodePathValue('grupo%2Fapi/a b?c#d+e')).toBe('grupo%2Fapi%2Fa%20b%3Fc%23d%2Be');
    });

    it('encodes a percent sign that starts no escape', () => {
        expect(encodePathValue('100% %ZZ %4')).toBe('100%25%20%25ZZ%20%254');
    });
});
