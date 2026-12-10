import { describe, expect, it } from 'vitest';

import { namedTypeOf } from '../../src/lib/named-type-of.js';

describe('the named type of a type as GraphQL writes it', () => {
    it('drops the lists and the marks of a required value', () => {
        expect(namedTypeOf('[[Episode!]]!')).toBe('Episode');
    });

    it('leaves a bare name as it is', () => {
        expect(namedTypeOf('String')).toBe('String');
    });
});
