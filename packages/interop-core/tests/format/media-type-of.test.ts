import { describe, expect, it } from 'vitest';

import { mediaTypeOf, PLAIN_BODY_TYPES, plainWordOf } from '../../src/format/media-type-of.js';

describe('mediaTypeOf', () => {
    it('keeps the media type of a Content-Type, without its parameters, in lower case', () => {
        expect(mediaTypeOf('Application/JSON; charset=utf-8')).toBe('application/json');
        expect(mediaTypeOf('  text/csv ')).toBe('text/csv');
        expect(mediaTypeOf('')).toBe('');
    });
});

describe('plainWordOf', () => {
    it('names each type a kind of body says alone by that kind', () => {
        for (const [word, type] of Object.entries(PLAIN_BODY_TYPES)) {
            expect(plainWordOf(type)).toBe(word);
        }
    });

    it('names no other type, nor one with parameters', () => {
        expect(plainWordOf('application/problem+json')).toBeUndefined();
        expect(plainWordOf('application/json; charset=utf-8')).toBeUndefined();
        expect(plainWordOf('')).toBeUndefined();
    });
});
