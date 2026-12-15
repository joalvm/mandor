import { describe, expect, it } from 'vitest';

import { unknownKeys } from '../../../src/validate/unknown-keys.js';

describe('unknownKeys', () => {
    it('names a key the read left out, at any depth, once for the key and not for what it holds', () => {
        const written = {
            app: 'sync',
            extra: 1,
            workspace: { name: 'A', note: { deep: true }, keep: { inside: 1, gone: 2 } },
        };
        const read = { app: 'sync', workspace: { name: 'A', keep: { inside: 1 } } };

        expect(unknownKeys(written, read)).toEqual([
            ['extra'],
            ['workspace', 'note'],
            ['workspace', 'keep', 'gone'],
        ]);
    });

    it('goes through a list by place and says which member holds the key', () => {
        const written = { collections: [{ name: 'a' }, { name: 'b', color: 'red' }] };
        const read = { collections: [{ name: 'a' }, { name: 'b' }] };

        expect(unknownKeys(written, read)).toEqual([['collections', 1, 'color']]);
    });

    it('finds nothing when the read keeps every key, and ignores a key the read added', () => {
        const written = { app: 'sync', workspace: { name: 'A' } };
        const read = { app: 'sync', workspace: { name: 'A', variables: [] }, environments: [] };

        expect(unknownKeys(written, read)).toEqual([]);
    });

    it('stops where the two no longer have the same shape', () => {
        expect(unknownKeys({ a: { b: 1 } }, { a: ['x'] })).toEqual([]);
        expect(unknownKeys({ a: [{ b: 1 }] }, { a: 'x' })).toEqual([]);
        expect(unknownKeys({ a: [{ b: 1 }, { c: 2 }] }, { a: [{}] })).toEqual([['a', 0, 'b']]);
    });

    it('walks nothing that is not an object or a list', () => {
        expect(unknownKeys('text', 'text')).toEqual([]);
        expect(unknownKeys(null, { a: 1 })).toEqual([]);
        expect(unknownKeys(5, undefined)).toEqual([]);
    });

    it('asks the read for the key itself, so a name the prototype owns is not taken as read', () => {
        const written = JSON.parse('{"toString": 1, "__proto__": 2, "kept": 3}') as unknown;

        expect(unknownKeys(written, { kept: 3 })).toEqual([['toString'], ['__proto__']]);
    });
});
