import { describe, expect, it } from 'vitest';

import { keyedChanges, keyedDifferences } from './support/keyed-differences.js';

describe('keyedDifferences', () => {
    it('finds nothing between two values that say the same, whatever the order of keys', () => {
        expect(keyedDifferences({ a: 1, b: { c: 2, d: 3 } }, { b: { d: 3, c: 2 }, a: 1 })).toEqual(
            [],
        );
    });

    it('names a leaf that changed, down through records and lists', () => {
        expect(keyedDifferences({ a: { b: [{ c: 1 }] } }, { a: { b: [{ c: 2 }] } })).toEqual([
            'a.b[0].c',
        ]);
    });

    it('reads a list of named entries by name: one that appears is one difference, the rest do not shift', () => {
        const before = {
            headers: [
                { key: 'A', value: '1' },
                { key: 'B', value: '2' },
            ],
        };
        const after = {
            headers: [
                { key: 'Content-Type', value: 'x' },
                { key: 'A', value: '1' },
                { key: 'B', value: '2' },
            ],
        };

        expect(keyedDifferences(before, after)).toEqual(['headers[+Content-Type]']);
    });

    it('names an entry that went by its place and name, and the leaves of the rest by name', () => {
        const before = {
            headers: [
                { key: 'A', value: '1' },
                { key: 'B', value: '2' },
                { key: 'C', value: '3' },
            ],
        };
        const after = {
            headers: [
                { key: 'A', value: '1' },
                { key: 'C', value: 'tres' },
            ],
        };

        expect(keyedDifferences(before, after)).toEqual(['headers[1:B]', 'headers[2:C].value']);
    });

    it('reads a name as the key of an entry when it has no key', () => {
        expect(
            keyedDifferences({ items: [{ name: 'a', n: 1 }] }, { items: [{ name: 'a', n: 2 }] }),
        ).toEqual(['items[0:a].n']);
    });

    it('tells apart the entries of a repeated name by value, then by how many came before', () => {
        const before = {
            query: [
                { key: 'q', value: '1' },
                { key: 'q', value: '2' },
                { key: 'q', value: '2' },
            ],
        };
        const after = {
            query: [
                { key: 'q', value: '2' },
                { key: 'q', value: '1' },
            ],
        };

        expect(keyedDifferences(before, after)).toEqual(['query[2:q=2#2]', 'query<order>']);
    });

    it('names the same entries in another order, once', () => {
        expect(
            keyedDifferences(
                { v: [{ name: 'a' }, { name: 'b' }] },
                { v: [{ name: 'b' }, { name: 'a' }] },
            ),
        ).toEqual(['v<order>']);
    });

    it('reads a pair by its first element', () => {
        expect(
            keyedDifferences(
                {
                    headers: [
                        ['A', '1'],
                        ['B', '2'],
                    ],
                },
                {
                    headers: [
                        ['B', '2'],
                        ['A', '1'],
                        ['C', '3'],
                    ],
                },
            ),
        ).toEqual(['headers[+C]', 'headers<order>']);
    });

    it('reads a list of anything else by index', () => {
        expect(keyedDifferences({ tags: ['x', 'y'] }, { tags: ['y', 'x'] })).toEqual([
            'tags[0]',
            'tags[1]',
        ]);
        expect(keyedDifferences({ tags: ['x'] }, { tags: ['x', 'y'] })).toEqual(['tags[+1]']);
    });

    it('takes a key that holds nothing for no key, and reports one a side lacks once', () => {
        expect(keyedDifferences({ a: 1, b: undefined }, { a: 1 })).toEqual([]);
        expect(keyedDifferences({ a: 1 }, { a: 1, b: { c: 2, d: [3] } })).toEqual(['b']);
        expect(keyedDifferences({ a: 1, b: { c: 2 } }, { a: 1 })).toEqual(['b']);
    });

    it('takes an empty list or record for nothing, and nothing for what is not empty', () => {
        expect(keyedDifferences({ k: 1, a: [] }, { k: 1 })).toEqual([]);
        expect(keyedDifferences({ a: [] }, { a: {} })).toEqual([]);
        expect(keyedDifferences({ k: 1 }, { k: 1, a: {} })).toEqual([]);
        expect(keyedDifferences({ a: [] }, { a: ['x'] })).toEqual(['a']);
    });

    it('takes for nothing what a reader takes for no value: an auth that defers, a body of none, true', () => {
        expect(keyedDifferences({ auth: { inherit: true } }, {})).toEqual([]);
        expect(keyedDifferences({ body: { type: 'none' } }, {})).toEqual([]);
        expect(keyedDifferences({ on: { enabled: true, x: 1 } }, { on: { x: 1 } })).toEqual([]);
        expect(keyedDifferences({ auth: { inherit: true } }, { auth: { type: 'bearer' } })).toEqual(
            ['auth'],
        );
        expect(keyedDifferences({ body: { type: 'none' } }, { body: { type: 'json' } })).toEqual([
            'body',
        ]);
        expect(keyedDifferences({ body: { type: 'text' } }, { body: { type: 'json' } })).toEqual([
            'body.type',
        ]);
        expect(keyedDifferences({ on: { enabled: false, x: 1 } }, { on: { x: 1 } })).toEqual([
            'on.enabled',
        ]);
    });

    it('tells a value from the text that prints like it', () => {
        expect(keyedDifferences({ n: 1, ok: true }, { n: '1', ok: 'true' })).toEqual(['n', 'ok']);
    });

    it('does not compare what the store assigns again, and matches the docs by position', () => {
        const before = {
            connections: [
                { id: 'a', name: 'Uno' },
                { id: 'b', name: 'Dos' },
            ],
            environments: [{ id: 'dev', name: 'Dev' }],
            graphqlSchemas: [{ id: 'g', name: 'G' }],
            docs: [{ name: 'intro', title: 'Intro' }],
        };
        const after = {
            connections: [
                { id: 'conexion-a', name: 'Uno' },
                { id: 'conexion-b', name: 'Otro' },
            ],
            environments: [{ id: 'entorno-dev', name: 'Dev' }],
            graphqlSchemas: [{ id: 'esquema', name: 'G' }],
            docs: [{ name: 'intro-md', title: 'Intro' }],
        };

        expect(keyedDifferences(before, after)).toEqual([
            'connections[1:Dos]',
            'connections[+Otro]',
        ]);
    });

    it('names a missing or an added entry of a list that goes by position', () => {
        const two = [{ title: 'a' }, { title: 'b' }];

        expect(keyedDifferences({ docs: two }, { docs: [two[0]] })).toEqual(['docs[1]']);
        expect(keyedDifferences({ docs: [two[0]] }, { docs: two })).toEqual(['docs[+1]']);
    });

    it('names a list that goes by position and is empty on a side as that one list', () => {
        expect(keyedDifferences({ docs: [{ title: 'a' }] }, { docs: [] })).toEqual(['docs']);
        expect(keyedDifferences({ docs: [] }, { docs: [{ title: 'a' }] })).toEqual(['docs']);
    });

    it('tells what each side holds where they differ', () => {
        const changes = keyedChanges(
            {
                n: 1,
                headers: [
                    { name: 'A', value: '1' },
                    { name: 'B', value: '2' },
                ],
            },
            {
                n: 2,
                headers: [
                    { name: 'B', value: '2' },
                    { name: 'C', value: '3' },
                ],
            },
        );

        expect(changes).toEqual([
            { path: 'headers[0:A]', was: { name: 'A', value: '1' }, now: undefined },
            { path: 'headers[+C]', was: undefined, now: { name: 'C', value: '3' } },
            { path: 'n', was: 1, now: 2 },
        ]);
    });
});
