import { describe, expect, it } from 'vitest';

import { nestedValue, prettyLines } from '../../src/pairs-json/pair-json-value.js';

describe('a value shown as an object', () => {
    it.each([
        ['{"b":1}', true],
        ['{"b":{"c":1}}', true],
        ['{"b":[1,2]}', true],
        ['[{"b":1},2]', true],
        ['[[1]]', true],
        ['[{}]', true],
        ['{"a":{{x}}}', true],
        ['{"a":"{{x}}"}', true],
        ['{"a":12345678901234567890}', true],
        ['{{x}}', false],
        ['{{a.b}}', false],
        ['{{x}}{{y}}', false],
        ['[{{x}}]', false],
        ['{}', false],
        ['[]', false],
        ['[1,2]', false],
        ['["a"]', false],
        ['1', false],
        ['"{\\"b\\":1}"', false],
        ['{"b": 1}', false],
        ['{ "b":1}', false],
        ['{"b":1,}', false],
        ['{"b":1}\n', false],
        ['{"b":1} {"c":2}', false],
        ['{"b":1}/* x */', false],
        ['{"b":1,"b":2}', true],
        ['{"b":', false],
        ['{"b":1', false],
        ['{"b" 1}', false],
        ['[1 2]', false],
        ['', false],
        ['{"b":1.}', false],
        ['{"b":"\u2028"}', false],
        ['{"b":"\\u2028"}', true],
    ])('says of %j that it is: %s', (text, nested) => {
        expect(nestedValue(text)).toBe(nested);
    });
});

describe('a value shown as lines', () => {
    it('puts a member or an element on each line, one level deeper than what holds it', () => {
        expect(prettyLines('{"a":1,"b":[1,{"c":2}],"d":{}}', '  ')).toEqual([
            '{',
            '  "a": 1,',
            '  "b": [',
            '    1,',
            '    {',
            '      "c": 2',
            '    }',
            '  ],',
            '  "d": {}',
            '}',
        ]);
    });

    it('keeps every token as it was written', () => {
        expect(prettyLines('{"a":1.0,"b":12345678901234567890,"c":{{x}}}', '\t')).toEqual([
            '{',
            '\t"a": 1.0,',
            '\t"b": 12345678901234567890,',
            '\t"c": {{x}}',
            '}',
        ]);
    });

    it('writes an empty list or object on its own line', () => {
        expect(prettyLines('[[],{}]', '  ')).toEqual(['[', '  [],', '  {}', ']']);
    });
});
