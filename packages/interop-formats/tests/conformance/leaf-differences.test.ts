import { describe, expect, it } from 'vitest';

import { leafDifferences } from './support/leaf-differences.js';

describe('leafDifferences', () => {
    it('finds nothing between two values that say the same', () => {
        expect(leafDifferences({ a: 1, b: [{ c: 'x' }] }, { a: 1, b: [{ c: 'x' }] })).toEqual([]);
    });

    it('ignores the order of the keys of a record', () => {
        expect(leafDifferences({ a: 1, b: { c: 2, d: 3 } }, { b: { d: 3, c: 2 }, a: 1 })).toEqual(
            [],
        );
    });

    it('reads a list by index: the same items in another order differ at both places', () => {
        expect(leafDifferences({ list: ['x', 'y'] }, { list: ['y', 'x'] })).toEqual([
            'list[0]',
            'list[1]',
        ]);
    });

    it('names the path of a leaf that changed, down through records and lists', () => {
        expect(leafDifferences({ a: { b: [{ c: 1 }] } }, { a: { b: [{ c: 2 }] } })).toEqual([
            'a.b[0].c',
        ]);
    });

    it('names a key that only one side has, and what hangs from it', () => {
        expect(leafDifferences({ a: 1 }, { a: 1, b: { c: 2, d: 3 } })).toEqual(['b.c', 'b.d']);
        expect(leafDifferences({ a: 1, b: 2 }, { a: 1 })).toEqual(['b']);
    });

    it('takes a key that holds undefined for no key', () => {
        expect(leafDifferences({ a: 1, b: undefined }, { a: 1 })).toEqual([]);
    });

    it('tells an empty list or record from nothing, and from one that holds something', () => {
        expect(leafDifferences({ k: 1, a: [] }, { k: 1 })).toEqual(['a']);
        expect(leafDifferences({ k: 1, a: {} }, { k: 1 })).toEqual(['a']);
        expect(leafDifferences({ a: [] }, { a: {} })).toEqual(['a']);
        expect(leafDifferences({ a: [] }, { a: ['x'] })).toEqual(['a', 'a[0]']);
    });

    it('tells a value from the text that prints like it', () => {
        expect(leafDifferences({ n: 1, ok: true }, { n: '1', ok: 'true' })).toEqual(['n', 'ok']);
    });

    it('names the root for a bare value', () => {
        expect(leafDifferences('a', 'b')).toEqual(['']);
        expect(leafDifferences(null, null)).toEqual([]);
    });
});
