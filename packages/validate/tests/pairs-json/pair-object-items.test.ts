import { describe, expect, it } from 'vitest';

import { lines, pair, written } from '../support/pair-rows.js';

describe('E5: objects, by style', () => {
    it('nests a key with brackets', () => {
        expect(written([pair('a[b]', '1'), pair('a[c]', '2')])).toBe(
            lines('{', '    "a": {', '        "b": 1,', '        "c": 2', '    }', '}'),
        );
    });

    it('nests a key with dots, and never one that holds a template', () => {
        expect(written([pair('a.b', '1'), pair('{{a.b}}', '2')], 'dots')).toBe(
            lines('{', '    "a": {', '        "b": 1', '    },', '    "{{a.b}}": 2', '}'),
        );
    });

    it('does not split a key the style does not nest', () => {
        const rows = [pair('a.b', '1'), pair('a[b]', '2'), pair('a[]', '3'), pair('a[b', '4')];

        expect(written(rows)).toBe(
            lines(
                '{',
                '    "a.b": 1,',
                '    "a": {',
                '        "b": 2',
                '    },',
                '    "a[]": 3,',
                '    "a[b": 4',
                '}',
            ),
        );
        expect(written([pair('a[b]', '1')], 'dots')).toBe(lines('{', '    "a[b]": 1', '}'));
        expect(written([pair('a[b]', '1'), pair('a.b', '2')], 'json')).toBe(
            lines('{', '    "a[b]": 1,', '    "a.b": 2', '}'),
        );
    });

    it('writes the key that ends in its own brackets as a list of the object', () => {
        expect(written([pair('a[b][]', '1')])).toBe(
            lines('{', '    "a": {', '        "b": [1]', '    }', '}'),
        );
    });

    it('shows a value that is an object as an object, in the style that says so', () => {
        expect(written([pair('a', '{"b":1}')], 'json')).toBe(
            lines('{', '    "a": {', '        "b": 1', '    }', '}'),
        );
        expect(written([pair('a', '{"b":1}')])).toBe(lines('{', '    "a": "{\\"b\\":1}"', '}'));
        expect(written([{ ...pair('a', '{"b":1}'), quoted: true }], 'json')).toBe(
            lines('{', '    "a": "{\\"b\\":1}"', '}'),
        );
    });

    it('keeps a value that only looks like an object as text', () => {
        const rows = [
            pair('a', '{"b": 1}'),
            pair('b', '{}'),
            pair('c', '[1,2]'),
            pair('d', '{"a":1'),
        ];

        expect(written(rows, 'json')).toBe(
            lines(
                '{',
                '    "a": "{\\"b\\": 1}",',
                '    "b": "{}",',
                '    "c": "[1,2]",',
                '    "d": "{\\"a\\":1"',
                '}',
            ),
        );
    });

    it('writes a list with something nested as one value in the style json', () => {
        expect(written([pair('a', '[{"b":1},2]')], 'json')).toBe(
            lines(
                '{',
                '    "a": [',
                '        {',
                '            "b": 1',
                '        },',
                '        2',
                '    ]',
                '}',
            ),
        );
    });
});

describe('E6: the position of a list of objects', () => {
    it('writes consecutive positions from 0 as a list of objects', () => {
        const rows = [pair('a[0][b]', '1'), pair('a[0][c]', '2'), pair('a[1][b]', '3')];

        expect(written(rows)).toBe(
            lines(
                '{',
                '    "a": [',
                '        {',
                '            "b": 1,',
                '            "c": 2',
                '        },',
                '        {',
                '            "b": 3',
                '        }',
                '    ]',
                '}',
            ),
        );
    });

    it('writes positions with a hole as the keys they are', () => {
        expect(written([pair('a[0][b]', '1'), pair('a[2][b]', '2')])).toBe(
            lines(
                '{',
                '    "a": {',
                '        "0": {',
                '            "b": 1',
                '        },',
                '        "2": {',
                '            "b": 2',
                '        }',
                '    }',
                '}',
            ),
        );
    });

    it('counts a disabled row in its position', () => {
        const rows = [pair('a[0][b]', '1', { enabled: false }), pair('a[1][b]', '2')];

        expect(written(rows)).toBe(
            lines(
                '{',
                '    "a": [',
                '        {',
                '            // "b": 1',
                '        },',
                '        {',
                '            "b": 2',
                '        }',
                '    ]',
                '}',
            ),
        );
    });

    it('writes a position with nothing after it as the key it is', () => {
        expect(written([pair('a[0]', 'x'), pair('a[1]', 'y')])).toBe(
            lines('{', '    "a": {', '        "0": "x",', '        "1": "y"', '    }', '}'),
        );
    });

    it('starts the positions again after a row that stands between', () => {
        const rows = [pair('a[0][b]', '1'), pair('a', 'x'), pair('a[0][b]', '2')];

        expect(written(rows)).toBe(
            lines(
                '{',
                '    "a": [',
                '        {',
                '            "b": 1',
                '        }',
                '    ],',
                '    "a": "x",',
                '    "a": [',
                '        {',
                '            "b": 2',
                '        }',
                '    ]',
                '}',
            ),
        );
    });
});
