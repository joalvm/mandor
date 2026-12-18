import { describe, expect, it } from 'vitest';

import { lines, pair, rowsOf } from '../support/pair-rows.js';

describe('E7 and E8: the rows a comment turns off', () => {
    it('reads a commented line as a disabled row', () => {
        const text = lines('{', '    // "a": 1,', '    "b": 2,', '    //"c": 3', '}');

        expect(rowsOf(text)).toEqual([
            pair('a', '1', { enabled: false }),
            pair('b', '2'),
            pair('c', '3', { enabled: false }),
        ]);
    });

    it('reads a whole object commented at once, with a comment inside', () => {
        const text = lines(
            '{',
            '    // "filter": {',
            '    //     // the date',
            '    //     "from": "2026",',
            '    //     "to": "2027"',
            '    // },',
            '    "after": 1',
            '}',
        );

        expect(rowsOf(text)).toEqual([
            pair('filter[from]', '2026', { description: 'the date', enabled: false }),
            pair('filter[to]', '2027', { enabled: false }),
            pair('after', '1'),
        ]);
    });

    it('reads a commented line that is not a row as the description it is', () => {
        const text = lines(
            '{',
            '    // 2026',
            '    "a": 1,',
            '    // "hola" es un saludo',
            '    "b": 2,',
            '    // "solo"',
            '    "c": 3',
            '}',
        );

        expect(rowsOf(text)).toEqual([
            pair('a', '1', { description: '2026' }),
            pair('b', '2', { description: '"hola" es un saludo' }),
            pair('c', '3', { description: '"solo"' }),
        ]);
    });

    it('reads a commented value inside a list as a disabled row', () => {
        const text = lines(
            '{',
            '    "a": [',
            '        1,',
            '        // 2,',
            '        // {{t}},',
            '        3',
            '    ]',
            '}',
        );

        expect(rowsOf(text)).toEqual([
            pair('a', '1'),
            pair('a', '2', { enabled: false }),
            pair('a', '{{t}}', { enabled: false }),
            pair('a', '3'),
        ]);
    });

    it('reads a commented object of a list, and keeps its position', () => {
        const text = lines(
            '{',
            '    "a": [',
            '        {"b": 1},',
            '        // {"b": 2},',
            '        {"b": 3}',
            '    ]',
            '}',
        );

        expect(rowsOf(text)).toEqual([
            pair('a[0][b]', '1'),
            pair('a[1][b]', '2', { enabled: false }),
            pair('a[2][b]', '3'),
        ]);
    });

    it('reads a line that starts like a row but is broken as a description', () => {
        expect(rowsOf(lines('{', '    // "a": 1 "b"', '    "c": 2', '}'))).toEqual([
            pair('c', '2', { description: '"a": 1 "b"' }),
        ]);
    });

    it('reads a commented text that holds no row, and keeps the description that waits', () => {
        expect(rowsOf(lines('{', '    /* nota */', '    // "a": {}', '    "b": 1', '}'))).toEqual([
            pair('b', '1', { description: 'nota' }),
        ]);
    });
});

describe('E8: a whole document turned off', () => {
    const OFF = lines('// {', '//     "a": 1,', '//     // uno', '//     "b": [2, 3]', '// }');

    it('reads every row of it turned off, with its descriptions', () => {
        expect(rowsOf(OFF)).toEqual([
            pair('a', '1', { enabled: false }),
            pair('b', '2', { description: 'uno', enabled: false }),
            pair('b', '3', { enabled: false }),
        ]);
    });

    it('reads it the same in the three styles, an object being one row in the style json', () => {
        const text = lines('// {', '//     "f": {"a": 1}', '// }');

        expect(rowsOf(text, 'brackets')).toEqual([pair('f[a]', '1', { enabled: false })]);
        expect(rowsOf(text, 'dots')).toEqual([pair('f.a', '1', { enabled: false })]);
        expect(rowsOf(text, 'json')).toEqual([pair('f', '{"a":1}', { enabled: false })]);
    });

    it('reads with the rows that are on, wherever they stand, and the note that follows', () => {
        expect(rowsOf(lines('// {', '//     "a": 1', '// }', '{"b": 2}'))).toEqual([
            pair('a', '1', { enabled: false }),
            pair('b', '2'),
        ]);
        expect(rowsOf(lines('// {', '//     "a": 1', '// }', '// nota'))).toEqual([
            pair('a', '1', { description: 'nota', enabled: false }),
        ]);
    });

    it('reads a document with no rows turned off as nothing, and a note above as before', () => {
        expect(rowsOf('// {}')).toEqual([]);
        expect(rowsOf(lines('// nota', '{ "a": 1 }'))).toEqual([
            pair('a', '1', { description: 'nota' }),
        ]);
        expect(rowsOf(lines('// "a": 1', '{}'))).toEqual([]);
    });

    it.each([
        ['an object left open', lines('// {', '//     "a": 1')],
        ['a key without value', lines('// {', '//     "a"', '// }')],
        ['a text that only starts like an object', '// { nota'],
    ])('does not read %s, instead of reading nothing', (_name, text) => {
        for (const nesting of ['brackets', 'dots', 'json'] as const) {
            expect(rowsOf(text, nesting)).toBeNull();
        }
    });
});

describe('E9: the descriptions', () => {
    it('gives a description to the row that follows, lines joined with a break', () => {
        const text = lines('{', '    // uno', '    /* dos */', '    // tres', '    "a": 1', '}');

        expect(rowsOf(text)).toEqual([pair('a', '1', { description: 'uno\ndos\ntres' })]);
    });

    it('gives the comment after a value to the row it follows', () => {
        expect(rowsOf('{"a": 1, // "b": 2\n"c": 3}')).toEqual([
            pair('a', '1', { description: '"b": 2' }),
            pair('c', '3'),
        ]);
        expect(rowsOf('{"a": 1 /* x */, "b": 2 /* y */ /* z */}')).toEqual([
            pair('a', '1', { description: 'x' }),
            pair('b', '2', { description: 'y\nz' }),
        ]);
    });

    it('adds what comes after the last row to that row', () => {
        expect(rowsOf('{\n"a": 1\n// al final\n}\n/* y otra */')).toEqual([
            pair('a', '1', { description: 'al final\ny otra' }),
        ]);
    });

    it('keeps a comment that is not on a line of its own for the row that follows', () => {
        expect(rowsOf('{ // abre\n"a": /* va */ 1 }')).toEqual([
            pair('a', '1', { description: 'abre\nva' }),
        ]);
    });

    it('gives the comments inside a value shown as an object to the row of the value', () => {
        const text =
            '{\n/* antes */\n"a": {\n"b": 1, // uno\n/* dos */ "c": [2, /* tres */ 3]\n}\n}';

        expect(rowsOf(text, 'json')).toEqual([
            pair('a', '{"b":1,"c":[2,3]}', { description: 'antes\nuno\ndos\ntres' }),
        ]);
    });
});
