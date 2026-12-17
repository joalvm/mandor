import { describe, expect, it } from 'vitest';

import { spellPlus } from '../../src/insomnia/spell-plus.js';

describe('the `+` of an Insomnia query text', () => {
    it('is spelled anew outside its references and tags', () => {
        expect(spellPlus("a+{{ _.b+c }}+{% base64 '+' %}+", '%2B')).toBe(
            "a%2B{{ _.b+c }}%2B{% base64 '+' %}%2B",
        );
    });
});
