import { describe, expect, it } from 'vitest';

import type { JsonPair } from '../../src/pairs-json/json-pair.js';
import { lines, pair, rowsOf, written } from '../support/pair-rows.js';

/** The rows of a text, written as text and read again: what the view does when a row changes. */
function throughText(rows: readonly JsonPair[]): JsonPair[] | null {
    return rowsOf(written(rows));
}

describe('E4 and E6: a list of simple values, by where it stands', () => {
    it('repeats the key of a list at the top, which is how most servers read a list', () => {
        expect(rowsOf('{"tag": ["a", "b"]}')).toEqual([pair('tag', 'a'), pair('tag', 'b')]);
    });

    it('keeps `tag[]` as the literal key it is when it is the key of a list at the top', () => {
        expect(rowsOf('{"tag[]": ["a", "b"]}')).toEqual([pair('tag[]', 'a'), pair('tag[]', 'b')]);
        expect(written([pair('tag[]', 'a'), pair('tag[]', 'b')])).toBe(
            lines('{', '    "tag[]": ["a", "b"]', '}'),
        );
        expect(written([pair('tag[]', 'a')])).toBe(lines('{', '    "tag[]": "a"', '}'));
    });

    it('writes a list inside an object with `[]`, so PHP and Rails keep every value', () => {
        expect(rowsOf('{"user": {"roles": ["a", "b"]}}')).toEqual([
            pair('user[roles][]', 'a'),
            pair('user[roles][]', 'b'),
        ]);
    });

    it('writes a list inside a list with its position, and `[]` on the leaf', () => {
        expect(rowsOf('{"tag": [[1, 2]]}')).toEqual([pair('tag[0][]', '1'), pair('tag[0][]', '2')]);
        expect(rowsOf('{"e": [[1], [2]]}')).toEqual([pair('e[0][]', '1'), pair('e[1][]', '2')]);
        expect(rowsOf('{"a": [[[1]]]}')).toEqual([pair('a[0][0][]', '1')]);
    });

    it('numbers what is nested and keeps a simple value of the same list in its own place', () => {
        expect(rowsOf('{"a": [1, [2]]}')).toEqual([pair('a', '1'), pair('a[1][]', '2')]);
        expect(rowsOf('{"u": {"r": [1, {"b": 2}]}}')).toEqual([
            pair('u[r][]', '1'),
            pair('u[r][1][b]', '2'),
        ]);
        expect(rowsOf('{"item": [{"id": 1}, {"id": 2}]}')).toEqual([
            pair('item[0][id]', '1'),
            pair('item[1][id]', '2'),
        ]);
    });

    it('turns off a simple element of a list inside brackets as the row of that list', () => {
        const text = lines(
            '{',
            '    "user": {',
            '        "roles": [',
            '            "a",',
            '            // "b",',
            '            "c"',
            '        ]',
            '    },',
            '    "a": [',
            '        [1],',
            '        // [2],',
            '        [3]',
            '    ]',
            '}',
        );

        expect(rowsOf(text)).toEqual([
            pair('user[roles][]', 'a'),
            pair('user[roles][]', 'b', { enabled: false }),
            pair('user[roles][]', 'c'),
            pair('a[0][]', '1'),
            pair('a[1][]', '2', { enabled: false }),
            pair('a[2][]', '3'),
        ]);
    });

    it('leaves the dots and the json as they were: the key repeats', () => {
        expect(rowsOf('{"user": {"roles": ["a", "b"]}}', 'dots')).toEqual([
            pair('user.roles', 'a'),
            pair('user.roles', 'b'),
        ]);
        expect(rowsOf('{"tag": [[1, 2]]}', 'dots')).toEqual([
            pair('tag.0', '1'),
            pair('tag.0', '2'),
        ]);
        expect(rowsOf('{"a": [1, "x"]}', 'json')).toEqual([pair('a', '1'), pair('a', 'x')]);
    });
});

describe('E4 and E6: what the rows show as', () => {
    it('shows the rows of a list inside an object as the list, and one row of them too', () => {
        expect(written([pair('user[roles][]', 'a'), pair('user[roles][]', 'b')])).toBe(
            lines('{', '    "user": {', '        "roles": ["a", "b"]', '    }', '}'),
        );
        expect(written([pair('user[roles][]', 'a')])).toBe(
            lines('{', '    "user": {', '        "roles": ["a"]', '    }', '}'),
        );
    });

    it('shows a list of lists as the lists it is', () => {
        expect(written([pair('tag[0][]', '1'), pair('tag[0][]', '2')])).toBe(
            lines('{', '    "tag": [', '        [1, 2]', '    ]', '}'),
        );
        expect(written([pair('e[0][]', '1'), pair('e[1][]', '2')])).toBe(
            lines('{', '    "e": [', '        [1],', '        [2]', '    ]', '}'),
        );
        expect(written([pair('a[0][0][]', '1')])).toBe(
            lines('{', '    "a": [', '        [', '            [1]', '        ]', '    ]', '}'),
        );
    });

    it('shows a list of objects and a list in the same list, each in its place', () => {
        expect(written([pair('a[0][b]', '1'), pair('a[1][]', '2')])).toBe(
            lines(
                '{',
                '    "a": [',
                '        {',
                '            "b": 1',
                '        },',
                '        [2]',
                '    ]',
                '}',
            ),
        );
    });

    it('comments the rows of a list that are off, in place, and keeps all of them in the list', () => {
        const rows = [
            pair('u[r][]', 'x'),
            pair('u[r][]', 'y', { enabled: false }),
            pair('u[r][]', 'z', { description: 'tres' }),
        ];

        expect(written(rows)).toBe(
            lines(
                '{',
                '    "u": {',
                '        "r": [',
                '            "x",',
                '            // "y",',
                '            /* tres */',
                '            "z"',
                '        ]',
                '    }',
                '}',
            ),
        );
        expect(rowsOf(written(rows))).toEqual(rows);
    });

    it('keeps a list that is all off a list', () => {
        const rows = [pair('u[r][]', 'x', { enabled: false })];

        expect(rowsOf(written(rows))).toEqual(rows);
        expect(
            rowsOf(written([pair('a[0][]', '1', { enabled: false }), pair('a[1][]', '2')])),
        ).toEqual([pair('a[0][]', '1', { enabled: false }), pair('a[1][]', '2')]);
    });
});

describe('E3 and E4: the forms that were written by hand, or before, stay as they are', () => {
    it('repeats the key of the rows of an object that repeat it, without making a list of them', () => {
        const rows = [pair('user[roles]', 'a'), pair('user[roles]', 'b')];

        expect(written(rows)).toBe(
            lines(
                '{',
                '    "user": {',
                '        "roles": "a",',
                '        "roles": "b"',
                '    }',
                '}',
            ),
        );
        expect(throughText(rows)).toEqual(rows);
    });

    it('writes the positions that carry no list as the keys they are', () => {
        const same = [pair('tag[0]', '1'), pair('tag[0]', '2')];
        const different = [pair('tag[0][0]', '1'), pair('tag[0][1]', '2')];

        expect(written(same)).toBe(
            lines('{', '    "tag": {', '        "0": 1,', '        "0": 2', '    }', '}'),
        );
        expect(throughText(same)).toEqual(same);
        expect(throughText(different)).toEqual(different);
        expect(written(different)).not.toContain('[[');
    });

    it('does not mix a row with `[]` and the same row without it', () => {
        const rows = [pair('a[b][]', '1'), pair('a[b]', '2'), pair('a[b][]', '3')];

        expect(throughText(rows)).toEqual(rows);
    });

    it('still folds the rows of the dots and the top of the brackets into a list', () => {
        expect(written([pair('a.b', '1'), pair('a.b', '2')], 'dots')).toBe(
            lines('{', '    "a": {', '        "b": [1, 2]', '    }', '}'),
        );
        expect(written([pair('a', '1'), pair('a', '2')])).toBe(lines('{', '    "a": [1, 2]', '}'));
    });

    it('does not take a key with a template, or one that nests no more, for a list', () => {
        const rows = [pair('a[{{b}}][]', '1'), pair('a[b][][]', '2'), pair('a[][]', '3')];

        expect(throughText(rows)).toEqual(rows);
    });
});
