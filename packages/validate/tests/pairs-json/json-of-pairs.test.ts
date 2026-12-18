import { describe, expect, it } from 'vitest';

import { jsonOfPairs, nestingOfPairs } from '../../src/index.js';
import { lines, pair, written } from '../support/pair-rows.js';

describe('the text a table of pairs is written as', () => {
    it('writes the example of the plan, whole', () => {
        const rows = [
            pair('page', '1', { description: 'Página actual' }),
            pair('limit', '{{limit}}'),
            pair('status', 'active'),
            pair('status', 'closed', { description: 'Los cerrados', enabled: false }),
            pair('tag', 'a'),
            pair('tag', 'b'),
            pair('filter[date][from]', '2026-01-01'),
            pair('filter[date][to]', '', { enabled: false }),
            pair('item[0][id]', '1'),
            pair('item[1][id]', '2'),
            pair('zip', '0123'),
            pair('sort', '-date', { enabled: false }),
        ];

        expect(written(rows)).toBe(
            lines(
                '{',
                '    /* Página actual */',
                '    "page": 1,',
                '    "limit": "{{limit}}",',
                '    "status": "active",',
                '    /* Los cerrados */',
                '    // "status": "closed",',
                '    "tag": ["a", "b"],',
                '    "filter": {',
                '        "date": {',
                '            "from": "2026-01-01",',
                '            // "to": ""',
                '        }',
                '    },',
                '    "item": [',
                '        {',
                '            "id": 1',
                '        },',
                '        {',
                '            "id": 2',
                '        }',
                '    ],',
                '    "zip": "0123",',
                '    // "sort": "-date"',
                '}',
            ),
        );
    });

    it('says an empty table as an empty object', () => {
        expect(written([])).toBe('{}');
        expect(written([pair('', '')])).toBe('{}');
    });

    it('indents with what the layout gives', () => {
        expect(jsonOfPairs([pair('a', '1')], { indent: '\t', nesting: 'brackets' })).toBe(
            '{\n\t"a": 1\n}',
        );
    });
});

describe('E1: what goes in quotes', () => {
    it('leaves a boolean and an exact number bare, and quotes everything else', () => {
        const rows = [
            pair('a', '1'),
            pair('b', 'true'),
            pair('c', '1.0'),
            pair('d', '0123'),
            pair('e', 'null'),
            pair('f', '{{t}}'),
            pair('g', '-0'),
            pair('h', '1e5'),
            pair('i', '01'),
            pair('j', '1.'),
            pair('k', ' 1'),
            pair('l', 'True'),
        ];

        expect(written(rows)).toBe(
            lines(
                '{',
                '    "a": 1,',
                '    "b": true,',
                '    "c": 1.0,',
                '    "d": "0123",',
                '    "e": "null",',
                '    "f": "{{t}}",',
                '    "g": -0,',
                '    "h": 1e5,',
                '    "i": "01",',
                '    "j": "1.",',
                '    "k": " 1",',
                '    "l": "True"',
                '}',
            ),
        );
    });

    it('quotes a template in the style the rows themselves ask for', () => {
        const rows = [pair('limit', '{{limit}}'), pair('page', '1')];

        expect(jsonOfPairs(rows, { indent: '    ', nesting: nestingOfPairs(rows) })).toBe(
            lines('{', '    "limit": "{{limit}}",', '    "page": 1', '}'),
        );
    });

    it('quotes the value of a row typed as a string', () => {
        expect(written([{ ...pair('a', '1'), quoted: true }, pair('b', '2')])).toBe(
            lines('{', '    "a": "1",', '    "b": 2', '}'),
        );
    });

    it('escapes what Monaco would take for a line break, and what JSON must escape', () => {
        const rows = [pair('a', '\u2028\u2029'), pair('b', '"\\\n\r\t'), pair('c', '\ud800')];

        expect(written(rows)).toBe(
            lines(
                '{',
                '    "a": "\\u2028\\u2029",',
                '    "b": "\\"\\\\\\n\\r\\t",',
                '    "c": "\\ud800"',
                '}',
            ),
        );
    });
});

describe('E13: the row that is not shown', () => {
    it('drops the row with no key, no value and no description', () => {
        expect(written([pair('a', '1'), pair('', ''), pair('a', '2')])).toBe(
            lines('{', '    "a": [1, 2]', '}'),
        );
    });

    it('keeps a row that holds only a description, or only a value', () => {
        expect(written([pair('', '', { description: 'nota' }), pair('a', 'v')])).toBe(
            lines('{', '    /* nota */', '    "": "",', '    "a": "v"', '}'),
        );
        expect(written([pair('', 'v')])).toBe(lines('{', '    "": "v"', '}'));
    });
});
