import { describe, expect, it } from 'vitest';

import { argumentKey, pathKey } from '../../src/tree/field-path.js';

describe('keys of the tree', () => {
    it('joins the steps of a path, fragments marked by their type', () => {
        expect(pathKey([{ field: 'hero' }, { on: 'Droid' }, { field: 'primaryFunction' }])).toBe(
            'hero/on:Droid/primaryFunction',
        );
    });

    it('gives the root itself the empty key', () => {
        expect(pathKey([])).toBe('');
    });

    it('names an argument after the field its path ends in', () => {
        expect(argumentKey([{ field: 'hero' }], 'episode')).toBe('hero(episode)');
        expect(argumentKey([{ field: 'hero' }, { field: 'friends' }], 'first')).toBe(
            'hero/friends(first)',
        );
    });
});
