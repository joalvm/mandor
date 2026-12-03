import { describe, expect, it } from 'vitest';

import { commaListOf, listOf, textOf } from '../../../src/cli/option-value.js';

describe('the value of an option', () => {
    it('is null when the option was not written, and what was written otherwise', () => {
        expect(textOf(undefined)).toBeNull();
        expect(textOf('')).toBe('');
        expect(textOf('Local')).toBe('Local');
    });

    it('is an empty list when a repeatable option was not written', () => {
        expect(listOf(undefined)).toEqual([]);
        expect(listOf(['a=1', 'b=2'])).toEqual(['a=1', 'b=2']);
    });

    it('splits the commas of a repeatable option that takes them, and drops the blanks', () => {
        expect(commaListOf(undefined)).toEqual([]);
        expect(commaListOf(['smoke, fast', 'slow', ' , '])).toEqual(['smoke', 'fast', 'slow']);
    });
});
