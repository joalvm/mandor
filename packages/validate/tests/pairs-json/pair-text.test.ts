import { describe, expect, it } from 'vitest';

import {
    decodedString,
    normalizedBreaks,
    scalarLiteral,
    stringLiteral,
} from '../../src/pairs-json/pair-text.js';

describe('a text as JSON writes it', () => {
    it('quotes it, and escapes what Monaco would take for a line break', () => {
        expect(stringLiteral('a"b\\c\n')).toBe('"a\\"b\\\\c\\n"');
        expect(stringLiteral('\u2028\u2029')).toBe('"\\u2028\\u2029"');
        expect(stringLiteral('\ud800')).toBe('"\\ud800"');
    });

    it.each([
        ['1', '1'],
        ['-0', '-0'],
        ['1.5e-3', '1.5e-3'],
        ['true', 'true'],
        ['false', 'false'],
        ['0123', '"0123"'],
        ['1.', '"1."'],
        ['.5', '".5"'],
        ['+1', '"+1"'],
        [' 1', '" 1"'],
        ['null', '"null"'],
        ['True', '"True"'],
        ['', '""'],
    ])('leaves bare only a boolean or a number as JSON writes it: %s', (value, literal) => {
        expect(scalarLiteral(value, undefined)).toBe(literal);
    });

    it('quotes what a row typed as a string holds, even a number', () => {
        expect(scalarLiteral('1', true)).toBe('"1"');
        expect(scalarLiteral('1', false)).toBe('1');
    });
});

describe('the breaks of a text', () => {
    it('are all one: a line feed', () => {
        expect(normalizedBreaks('a\r\nb\rc\u2028d\u2029e\nf')).toBe('a\nb\nc\nd\ne\nf');
    });
});

describe('the text a string literal says', () => {
    it('is what JSON reads in it', () => {
        expect(decodedString('"a\\nb\\u00e9\\""')).toBe('a\nb\u00e9"');
    });

    it('takes a control character hidden inside a template as the character it is', () => {
        expect(decodedString('"{{a\tb\rc}}"')).toBe('{{a\tb\rc}}');
        expect(decodedString('"\u007f"')).toBe('\u007f');
    });
});
