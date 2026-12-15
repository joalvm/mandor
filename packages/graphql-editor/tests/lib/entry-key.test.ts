import { createElement } from 'react';
import { describe, expect, it } from 'vitest';

import { entryKeyOf } from '../../src/lib/entry-key.js';

describe('the key of an entry of a list of the documentation', () => {
    it('is the key the entry was given', () => {
        expect(entryKeyOf(createElement('span', { key: 'hero' }), 3)).toBe('hero');
    });

    it('is its place when it was given none, or is no element', () => {
        expect(entryKeyOf(createElement('span'), 3)).toBe('3');
        expect(entryKeyOf('text', 4)).toBe('4');
    });
});
