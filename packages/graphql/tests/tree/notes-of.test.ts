import { describe, expect, it } from 'vitest';

import { deprecationOf, descriptionOf } from '../../src/tree/notes-of.js';

describe('the notes of a schema element', () => {
    it('gives the description as a key only when there is one', () => {
        expect(descriptionOf({ description: 'A hero.' })).toEqual({ description: 'A hero.' });
        expect(descriptionOf({ description: null })).toEqual({});
        expect(descriptionOf({})).toEqual({});
    });

    it('gives the reason of a deprecation as a key only when there is one', () => {
        expect(deprecationOf({ deprecationReason: 'Old' })).toEqual({ deprecation: 'Old' });
        expect(deprecationOf({ deprecationReason: null })).toEqual({});
        expect(deprecationOf({})).toEqual({});
    });
});
