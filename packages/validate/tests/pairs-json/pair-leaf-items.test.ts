import { describe, expect, it } from 'vitest';

import { lines, pair, written } from '../support/pair-rows.js';

describe('E3 and E4: which rows make a list', () => {
    it('writes the same key twice when other rows stand between', () => {
        expect(written([pair('a', '1'), pair('b', '2'), pair('a', '3')])).toBe(
            lines('{', '    "a": 1,', '    "b": 2,', '    "a": 3', '}'),
        );
    });

    it('makes a list of two or more consecutive rows with the same key', () => {
        expect(written([pair('a', '1'), pair('a', 'x'), pair('a', '3')])).toBe(
            lines('{', '    "a": [1, "x", 3]', '}'),
        );
    });

    it('keeps one enabled row and its disabled alternatives on lines of their own', () => {
        const rows = [
            pair('a', '1', { enabled: false }),
            pair('a', '2'),
            pair('a', '3', { enabled: false }),
        ];

        expect(written(rows)).toBe(
            lines('{', '    // "a": 1,', '    "a": 2,', '    // "a": 3', '}'),
        );
    });

    it('lists the enabled rows and comments the others in place', () => {
        const rows = [pair('a', 'x'), pair('a', 'y', { enabled: false }), pair('a', 'z')];

        expect(written(rows)).toBe(
            lines(
                '{',
                '    "a": [',
                '        "x",',
                '        // "y",',
                '        "z"',
                '    ]',
                '}',
            ),
        );
    });

    it('opens a list that carries a description, one line per element', () => {
        const rows = [pair('a', '1', { description: 'uno' }), pair('a', '2')];

        expect(written(rows)).toBe(
            lines('{', '    "a": [', '        /* uno */', '        1,', '        2', '    ]', '}'),
        );
    });
});
