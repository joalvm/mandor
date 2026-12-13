import { describe, expect, it } from 'vitest';

import { isContentType, withContentType } from '../../src/snippet/content-type-header.js';

describe('the header that names the type of a body', () => {
    it('is found whatever the case of its name', () => {
        expect(isContentType(['CONTENT-TYPE', 'text/plain'])).toBe(true);
        expect(isContentType(['content-length', '3'])).toBe(false);
    });

    it('is added only when the request does not already name one', () => {
        expect(withContentType([['Accept', '*/*']], 'application/json')).toEqual([
            ['Accept', '*/*'],
            ['Content-Type', 'application/json'],
        ]);
        expect(withContentType([['content-type', 'text/csv']], 'application/json')).toEqual([
            ['content-type', 'text/csv'],
        ]);
    });
});
