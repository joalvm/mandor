import { describe, expect, it } from 'vitest';

import { lines, pair, written } from '../support/pair-rows.js';

describe('E7 to E11: comments', () => {
    it('puts a comma on every row that has another after it, enabled or not', () => {
        expect(written([pair('a', '1', { enabled: false }), pair('b', '2')])).toBe(
            lines('{', '    // "a": 1,', '    "b": 2', '}'),
        );
        expect(written([pair('a', '1'), pair('b', '2', { enabled: false })])).toBe(
            lines('{', '    "a": 1,', '    // "b": 2', '}'),
        );
    });

    it('writes a description with a block comment, however it starts', () => {
        const rows = [
            pair('a', '1', { description: '// 2026' }),
            pair('b', '2', { description: '"c": 3' }),
            pair('d', '4', { description: '/* x' }),
        ];

        expect(written(rows)).toBe(
            lines(
                '{',
                '    /* // 2026 */',
                '    "a": 1,',
                '    /* "c": 3 */',
                '    "b": 2,',
                '    /* /* x */',
                '    "d": 4',
                '}',
            ),
        );
    });

    it('escapes what would close the comment, and keeps the backslashes it finds', () => {
        const rows = [
            pair('a', '1', { description: 'x */ y' }),
            pair('b', '2', { description: '*\\/' }),
            pair('c', '3', { description: '*\\\\/' }),
        ];

        expect(written(rows)).toBe(
            lines(
                '{',
                '    /* x *\\/ y */',
                '    "a": 1,',
                '    /* *\\\\/ */',
                '    "b": 2,',
                '    /* *\\\\\\/ */',
                '    "c": 3',
                '}',
            ),
        );
    });

    it('writes one comment for each line of a description, whatever breaks it', () => {
        const expected = lines(
            '{',
            '    /* uno */',
            '    /*  */',
            '    /* dos */',
            '    "a": 1',
            '}',
        );

        expect(written([pair('a', '1', { description: 'uno\n\ndos' })])).toBe(expected);
        expect(written([pair('a', '1', { description: 'uno\r\n\u2028dos' })])).toBe(expected);
        expect(written([pair('a', '1', { description: 'uno\r\r\u2029dos' })])).toBe(
            lines(
                '{',
                '    /* uno */',
                '    /*  */',
                '    /*  */',
                '    /* dos */',
                '    "a": 1',
                '}',
            ),
        );
    });

    it('keeps the spaces a description starts and ends with', () => {
        expect(written([pair('a', '1', { description: ' x ' })])).toBe(
            lines('{', '    /*  x  */', '    "a": 1', '}'),
        );
    });

    it('keeps a description in the object that holds the row, before the row', () => {
        const rows = [pair('a[b]', '1', { description: 'dentro' })];

        expect(written(rows)).toBe(
            lines('{', '    "a": {', '        /* dentro */', '        "b": 1', '    }', '}'),
        );
    });

    it('writes a disabled row that holds a value shown as an object, line by line', () => {
        expect(written([pair('a', '{"b":1}', { enabled: false }), pair('c', '2')], 'json')).toBe(
            lines('{', '    // "a": {', '    //     "b": 1', '    // },', '    "c": 2', '}'),
        );
    });
});
