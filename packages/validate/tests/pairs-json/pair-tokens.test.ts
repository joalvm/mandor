import { createScanner } from 'jsonc-parser';
import { describe, expect, it } from 'vitest';

import { PAIR_KIND } from '../../src/pairs-json/pair-kinds.js';
import { scanPairs } from '../../src/pairs-json/pair-tokens.js';

describe('the kinds of token', () => {
    it('are the numbers the scanner of jsonc-parser gives', () => {
        const scanner = createScanner('{}[],:null true false "s" 1 // c\n/* d */', false);
        const found: number[] = [];

        for (let kind: number = scanner.scan(); kind !== PAIR_KIND.eof; kind = scanner.scan()) {
            found.push(kind);
        }

        expect(found).toEqual([
            PAIR_KIND.openBrace,
            PAIR_KIND.closeBrace,
            PAIR_KIND.openBracket,
            PAIR_KIND.closeBracket,
            PAIR_KIND.comma,
            PAIR_KIND.colon,
            PAIR_KIND.nullValue,
            PAIR_KIND.trivia,
            PAIR_KIND.trueValue,
            PAIR_KIND.trivia,
            PAIR_KIND.falseValue,
            PAIR_KIND.trivia,
            PAIR_KIND.string,
            PAIR_KIND.trivia,
            PAIR_KIND.number,
            PAIR_KIND.trivia,
            PAIR_KIND.lineComment,
            PAIR_KIND.lineBreak,
            PAIR_KIND.blockComment,
        ]);
    });
});

describe('the tokens of a text', () => {
    it('leave out the spacing, and keep where each one is', () => {
        const scan = scanPairs('{ "a": 1,\n  // x\n  /* y */ "b": 2 }');

        expect(scan.fault).toBeNull();
        expect(scan.tokens.map((token) => [token.text, token.line, token.own])).toEqual([
            ['{', 0, true],
            ['"a"', 0, false],
            [':', 0, false],
            ['1', 0, false],
            [',', 0, false],
            ['// x', 1, true],
            ['/* y */', 2, true],
            ['"b"', 2, false],
            [':', 2, false],
            ['2', 2, false],
            ['}', 2, false],
        ]);
        expect(scan.end).toEqual({
            end: 35,
            kind: PAIR_KIND.eof,
            line: 2,
            offset: 35,
            own: false,
            text: '',
        });
    });

    it('count the breaks inside a block comment, and the ones of every kind', () => {
        const scan = scanPairs('/* a\nb\r\nc */ "x"\r"y"');

        expect(scan.tokens.map((token) => [token.text, token.line, token.own])).toEqual([
            ['/* a\nb\r\nc */', 0, true],
            ['"x"', 2, false],
            ['"y"', 3, true],
        ]);
    });

    it('keep the text of a template as it was written', () => {
        const scan = scanPairs('{"a": {{x}}, "b": "{{y}}"}');

        expect(scan.fault).toBeNull();
        expect(scan.tokens.map((token) => token.text)).toContain('{{x}}');
        expect(scan.tokens.map((token) => token.text)).toContain('"{{y}}"');
    });

    it('say a comment left open could be closed, and anything else could not', () => {
        expect(scanPairs('{ /* x').fault).toBe('incomplete');
        expect(scanPairs('{ "a": 1.').fault).toBe('invalid');
        expect(scanPairs('{ "a": "x').fault).toBe('invalid');
        expect(scanPairs('{ "a": "\\q" }').fault).toBe('invalid');
        expect(scanPairs('{ "a": "\t" }').fault).toBe('invalid');
        expect(scanPairs('{ "a": 1 }').fault).toBeNull();
    });

    it('end with the end of an empty text on the first line, of its own', () => {
        expect(scanPairs('').end).toEqual({
            end: 0,
            kind: PAIR_KIND.eof,
            line: 0,
            offset: 0,
            own: true,
            text: '',
        });
    });
});
