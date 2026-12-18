import { describe, expect, it } from 'vitest';

import { pairsOfJson, unreadPairs } from '../../src/index.js';
import { lines, pair, rowsOf } from '../support/pair-rows.js';

describe('the rows a text of pairs is read as', () => {
    it('reads the example of the plan, whole', () => {
        const text = lines(
            '{',
            '    // Página actual',
            '    "page": 1,',
            '    "limit": "{{limit}}",',
            '    "status": "active",',
            '    // Los cerrados',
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
        );

        expect(pairsOfJson(text, 'brackets')).toEqual({
            nested: true,
            pairs: [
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
            ],
        });
    });

    it('reads nothing from a text that is nothing', () => {
        const nothing = { nested: false, pairs: [] };

        expect(pairsOfJson('', 'brackets')).toEqual(nothing);
        expect(pairsOfJson(' \n\t', 'brackets')).toEqual(nothing);
        expect(pairsOfJson('{}', 'brackets')).toEqual(nothing);
        expect(pairsOfJson('// "a": 1\n/* b */', 'brackets')).toEqual(nothing);
        expect(pairsOfJson('/* a */ { /* b */ } // c', 'brackets')).toEqual(nothing);
    });
});

describe('E12: a text that is not read', () => {
    it.each([
        ['an array', '[1, 2]'],
        ['a number', '1'],
        ['a string', '"a"'],
        ['a second document', '{} {}'],
        ['a word', 'hola'],
        ['an object left open', '{"a": 1'],
        ['a key without value', '{"a"}'],
        ['a key without colon', '{"a" 1}'],
        ['a value without key', '{1}'],
        ['two values without a comma', '{"a": 1 "b": 2}'],
        ['a comma first', '{, "a": 1}'],
        ['two commas', '{"a": 1,, "b": 2}'],
        ['a missing value', '{"a": }'],
        ['a leading zero', '{"a": 01}'],
        ['a lone dot', '{"a": .5}'],
        ['a string left open', '{"a": "x}'],
        ['a bad escape', '{"a": "\\x"}'],
        ['a comment left open', '{"a": 1} /* x'],
        ['a stray closer', '{"a": 1}}'],
        ['a template that holds a quote', '{"a": {{x"}}}'],
    ])('rejects %s whole', (_name, text) => {
        for (const nesting of ['brackets', 'dots', 'json'] as const) {
            expect(pairsOfJson(text, nesting)).toBeNull();
        }
    });

    it('does not read half of a text that breaks in the middle', () => {
        expect(rowsOf('{"a": 1, "b": [1, 2, "c": 3}')).toBeNull();
    });

    it('stops reading what nests too deep', () => {
        const deep = (levels: number): string => '{"a": '.repeat(levels) + '1' + '}'.repeat(levels);

        expect(rowsOf(deep(300))).toBeNull();
        expect(rowsOf(deep(300), 'json')).toBeNull();
        expect(rowsOf(deep(100))).toHaveLength(1);
        expect(rowsOf(deep(100), 'json')).toHaveLength(1);
    });
});

describe('E2: a value is the text it was written as', () => {
    it('keeps a number and a boolean exactly as they are written', () => {
        const text =
            '{"a": 1.0, "b": 12345678901234567890, "c": -0, "d": 1E+5, "e": true, "f": false}';

        expect(rowsOf(text)?.map((row) => row.value)).toEqual([
            '1.0',
            '12345678901234567890',
            '-0',
            '1E+5',
            'true',
            'false',
        ]);
    });

    it('reads null as no value, like an empty string', () => {
        expect(rowsOf('{"a": null, "b": ""}')).toEqual([pair('a'), pair('b')]);
    });

    it('reads a template without quotes as its own text', () => {
        expect(rowsOf('{"a": {{limit}}, "b": {{a}}{{b}}}')).toEqual([
            pair('a', '{{limit}}'),
            pair('b', '{{a}}{{b}}'),
        ]);
    });

    it('reads the escapes of a string, and the template that holds a raw character', () => {
        const text = '{"a\\u0041": "\\"\\\\\\/\\b\\f\\n\\r\\t\\u2028\\ud800", "b": "{{x\ty}}"}';

        expect(rowsOf(text)).toEqual([
            pair('aA', '"\\/\b\f\n\r\t\u2028\ud800'),
            pair('b', '{{x\ty}}'),
        ]);
    });

    it('keeps every key, and the ones an object would lose', () => {
        const text = '{"a": 1, "__proto__": 2, "a": 3, "constructor": 4, "": 5}';

        expect(rowsOf(text)?.map((row) => row.key)).toEqual([
            'a',
            '__proto__',
            'a',
            'constructor',
            '',
        ]);
    });

    it('accepts the commas the editor accepts', () => {
        expect(rowsOf('{"a": 1,}')).toEqual([pair('a', '1')]);
        expect(rowsOf('{"a": [1, 2,],}')).toEqual([pair('a', '1'), pair('a', '2')]);
    });
});

describe('E10 and E11: the block comments', () => {
    it('takes one space off each end and undoes the escape', () => {
        const text = '{/* a *\\/ b */ "a": 1,\n/**/ /*  x  */ /* *\\\\/ */ "b": 2}';

        expect(rowsOf(text)).toEqual([
            pair('a', '1', { description: 'a */ b' }),
            pair('b', '2', { description: '\n x \n*\\/' }),
        ]);
    });

    it('reads the breaks of a comment as one break', () => {
        expect(rowsOf('{/* a\r\nb\rc\u2028d\u2029e */ "a": 1}')).toEqual([
            pair('a', '1', { description: 'a\nb\nc\nd\ne' }),
        ]);
    });
});

describe('E13: the row that is not shown', () => {
    it('drops the row with no key, no value and no description', () => {
        expect(rowsOf('{"": "", "a": 1, "": null}')).toEqual([pair('a', '1')]);
    });

    it('keeps the row that holds a description, or a value, or a key', () => {
        expect(rowsOf('{/* x */ "": "", "": "v", "k": ""}')).toEqual([
            pair('', '', { description: 'x' }),
            pair('', 'v'),
            pair('k'),
        ]);
    });
});

describe('a template stays in its string', () => {
    it('does not let a template run across the quotes of a text that reads', () => {
        expect(rowsOf('{"a": "{{x", "b": "y}}"}')).toEqual([pair('a', '{{x'), pair('b', 'y}}')]);
    });
});

describe('a row turned off inside a value the style json keeps whole', () => {
    const OFF_IN_OBJECT = lines(
        '{',
        '    "x": 1,',
        '    "filter": {',
        '        // "to": ""',
        '    }',
        '}',
    );
    const OFF_IN_LIST = lines(
        '{',
        '    "x": 1,',
        '    "l": [',
        '        {"a": 1},',
        '        // 2',
        '    ]',
        '}',
    );

    it('is not read: the value holds no row, so it would be lost or end up under another row', () => {
        expect(pairsOfJson(OFF_IN_OBJECT, 'json')).toBeNull();
        expect(pairsOfJson(OFF_IN_LIST, 'json')).toBeNull();
    });

    it('is a row turned off in the styles that walk into the value', () => {
        expect(rowsOf(OFF_IN_OBJECT, 'brackets')).toEqual([
            pair('x', '1'),
            pair('filter[to]', '', { enabled: false }),
        ]);
        expect(rowsOf(OFF_IN_OBJECT, 'dots')).toEqual([
            pair('x', '1'),
            pair('filter.to', '', { enabled: false }),
        ]);
    });

    it('is a row turned off still when it is an element of a list of simple values', () => {
        expect(
            rowsOf(lines('{', '    "l": [', '        1,', '        // 2', '    ]', '}'), 'json'),
        ).toEqual([pair('l', '1'), pair('l', '2', { enabled: false })]);
    });

    it('is a note, as before, when it does not start like a row', () => {
        const text = lines('{', '    "f": {', '        // nota', '        "a": 1', '    }', '}');

        expect(rowsOf(text, 'json')).toEqual([pair('f', '{"a":1}', { description: 'nota' })]);
        expect(rowsOf('{"f": {/* "a": 1 */ "b": 2}}', 'json')).toEqual([
            pair('f', '{"b":2}', { description: '"a": 1' }),
        ]);
    });
});

describe('where a text stops reading', () => {
    it('is nowhere when it reads', () => {
        expect(unreadPairs('{"a": 1}', 'brackets')).toBeNull();
        expect(unreadPairs('', 'json')).toBeNull();
    });

    it('is the token that broke it, and the whole text when the scanner broke first', () => {
        expect(unreadPairs('[1]', 'brackets')).toEqual({ from: 0, offRow: false, to: 1 });
        expect(unreadPairs('{"a": 1} 2', 'brackets')).toEqual({ from: 9, offRow: false, to: 10 });
        expect(unreadPairs('{"a": /* 1}', 'brackets')).toEqual({ from: 0, offRow: false, to: 11 });
    });

    it('is the line, and says so, when it turns a row off inside a value', () => {
        const text = '{\n    "f": {\n        // "a": 1\n    }\n}';

        expect(unreadPairs(text, 'json')).toEqual({ from: 21, offRow: true, to: 30 });
        expect(unreadPairs(text, 'brackets')).toBeNull();
    });
});
