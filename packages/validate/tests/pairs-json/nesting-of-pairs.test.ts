import { describe, expect, it } from 'vitest';

import { nestingOfPairs } from '../../src/index.js';
import { pair } from '../support/pair-rows.js';

describe('the style that shows some rows as they are', () => {
    it('is brackets when a key nests with them', () => {
        expect(nestingOfPairs([pair('a'), pair('b[c]')])).toBe('brackets');
        expect(nestingOfPairs([pair('a', '{"b":1}'), pair('b[c]')])).toBe('brackets');
    });

    it('is json when no key nests and a value is an object', () => {
        expect(nestingOfPairs([pair('a', '{"b":1}')])).toBe('json');
        expect(nestingOfPairs([pair('a', '1'), pair('b', '[{"c":1}]')])).toBe('json');
    });

    it('is brackets for a template, which stands as a text and not as an object', () => {
        expect(nestingOfPairs([pair('limit', '{{limit}}')])).toBe('brackets');
        expect(nestingOfPairs([pair('a', '{{x}}{{y}}'), pair('b', '[{{x}}]')])).toBe('brackets');
    });

    it('is brackets when nothing nests, and never dots', () => {
        expect(nestingOfPairs([])).toBe('brackets');
        expect(nestingOfPairs([pair('a.b', '1'), pair('a.c', '2')])).toBe('brackets');
        expect(
            nestingOfPairs([pair('a[]', '{}'), pair('b', '[1,2]'), pair('{{a[b]}}', '{"x":1}')]),
        ).toBe('json');
    });
});
