import { describe, expect, it } from 'vitest';

import { pairsOfJson } from '../../src/index.js';
import { lines, pair, rowsOf } from '../support/pair-rows.js';

describe('E5 and E6: objects and lists, by style', () => {
    it('reads an object as the keys of the brackets, dots or json', () => {
        const text = '{"a": {"b": {"c": 1}, "d": 2}}';

        expect(rowsOf(text)).toEqual([pair('a[b][c]', '1'), pair('a[d]', '2')]);
        expect(rowsOf(text, 'dots')).toEqual([pair('a.b.c', '1'), pair('a.d', '2')]);
        expect(rowsOf(text, 'json')).toEqual([pair('a', '{"b":{"c":1},"d":2}')]);
    });

    it('says whether something was nested', () => {
        expect(pairsOfJson('{"a": 1, "b": [1, 2]}', 'brackets')?.nested).toBe(false);
        expect(pairsOfJson('{"a": {"b": 1}}', 'brackets')?.nested).toBe(true);
        expect(pairsOfJson('{"a": [{"b": 1}]}', 'dots')?.nested).toBe(true);
        expect(pairsOfJson('{"a": {"b": 1}}', 'json')?.nested).toBe(true);
        expect(pairsOfJson('{"a": [1, 2]}', 'json')?.nested).toBe(false);
        expect(pairsOfJson('{"a": {}, "b": []}', 'brackets')?.nested).toBe(false);
    });

    it('reads a key with its own brackets as the key it is, and only a list as `[]`', () => {
        expect(rowsOf('{"a": {"b[]": 1}}')).toEqual([pair('a[b[]]', '1')]);
        expect(rowsOf('{"a": {"b": [1]}}')).toEqual([pair('a[b][]', '1')]);
        expect(rowsOf('{"a[]": 1}')).toEqual([pair('a[]', '1')]);
        expect(rowsOf('{"a": {"": 1}}')).toEqual([pair('a[]', '1')]);
    });

    it('repeats the key of a list of simple values and numbers a list of objects', () => {
        const text = '{"a": [1, "x"], "b": [{"c": 1}, {"c": 2, "d": 3}], "e": [[1], [2]]}';

        expect(rowsOf(text)).toEqual([
            pair('a', '1'),
            pair('a', 'x'),
            pair('b[0][c]', '1'),
            pair('b[1][c]', '2'),
            pair('b[1][d]', '3'),
            pair('e[0][]', '1'),
            pair('e[1][]', '2'),
        ]);
    });

    it('counts a commented element, empty or not, in its position', () => {
        const text = lines(
            '{',
            '    "a": [',
            '        // {"b": 1},',
            '        {},',
            '        {"b": 3}',
            '    ]',
            '}',
        );

        expect(rowsOf(text)).toEqual([
            pair('a[0][b]', '1', { enabled: false }),
            pair('a[2][b]', '3'),
        ]);
    });

    it('reads a list of simple values as repeated keys in the style json, and the rest as one value', () => {
        expect(rowsOf('{"a": [1, "x", null], "b": [], "c": {}}', 'json')).toEqual([
            pair('a', '1'),
            pair('a', 'x'),
            pair('a'),
        ]);
        expect(
            rowsOf('{"a": [{"b": 1}, 2], "b": [[]], "c": [ 1 , { "d" : {{t}} } ]}', 'json'),
        ).toEqual([pair('a', '[{"b":1},2]'), pair('b', '[[]]'), pair('c', '[1,{"d":{{t}}}]')]);
    });

    it('dots read positions as keys', () => {
        expect(rowsOf('{"a": [{"b": 1}], "c": {"0": 2}}', 'dots')).toEqual([
            pair('a.0.b', '1'),
            pair('c.0', '2'),
        ]);
    });
});
