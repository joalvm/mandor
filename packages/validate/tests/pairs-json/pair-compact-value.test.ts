import { describe, expect, it } from 'vitest';

import { compactValue, isSimpleList } from '../../src/pairs-json/pair-compact-value.js';
import { readingOf } from '../../src/pairs-json/pair-reading.js';
import { scanPairs } from '../../src/pairs-json/pair-tokens.js';
import { UnreadablePairs } from '../../src/pairs-json/unreadable-pairs.js';

function readingFor(text: string) {
    return readingOf(scanPairs(text), 'json', false);
}

describe('a value on one line', () => {
    it.each([
        ['1', '1', false],
        ['"a"', '"a"', false],
        ['null', 'null', false],
        ['{}', '{}', false],
        ['[]', '[]', false],
        ['{ "a" : 1 , "b" : [ 1 , 2 ] }', '{"a":1,"b":[1,2]}', false],
        ['[ 1 , 2 , ]', '[1,2]', false],
        ['[ 1 , { "a" : 1 } ]', '[1,{"a":1}]', true],
        ['[[ ]]', '[[]]', true],
        ['{"a":{{x}}}', '{"a":{{x}}}', false],
        ['{"a": 12345678901234567890}', '{"a":12345678901234567890}', false],
    ])('is %j written as %j, with something nested in a list: %s', (text, compact, nested) => {
        expect(compactValue(readingFor(text))).toEqual({ nested, text: compact });
    });

    it('leaves its comments waiting for the row it ends up in', () => {
        const reading = readingFor('{ /* uno */ "a": 1, // dos\n "b": [ /* tres */ 2 ] }');

        expect(compactValue(reading).text).toBe('{"a":1,"b":[2]}');
        expect(reading.pending).toEqual(['uno', 'dos', 'tres']);
    });

    it('refuses, when it is the value of a row, a line that turns off a row inside it', () => {
        const text = '{ "a": {\n // "b": 1\n } }';

        expect(() => compactValue(readingFor(text), true)).toThrow(UnreadablePairs);
        expect(() => compactValue(readingFor('[ 1,\n // 2\n ]'), true)).toThrow(UnreadablePairs);
        expect(compactValue(readingFor(text)).text).toBe('{"a":{}}');
        expect(compactValue(readingFor('{ "a": {\n // nota\n } }'), true).text).toBe('{"a":{}}');
    });

    it.each([
        '',
        ']',
        '{',
        '{"a"}',
        '{"a":}',
        '{1:2}',
        '{"a" 1}',
        '{"a":1 "b":2}',
        '[1 2]',
        '[1,',
        '{"a":1,',
    ])('refuses %j', (text) => {
        expect(() => compactValue(readingFor(text))).toThrow(UnreadablePairs);
    });

    it('refuses what nests too deep', () => {
        expect(() => compactValue(readingFor('['.repeat(300) + ']'.repeat(300)))).toThrow(
            UnreadablePairs,
        );
        expect(compactValue(readingFor('['.repeat(100) + ']'.repeat(100))).nested).toBe(true);
    });
});

describe('a list that holds only simple values', () => {
    it('says so without moving the reading', () => {
        const reading = readingFor('[1, /* nota */ "a", null]');

        expect(isSimpleList(reading)).toBe(true);
        expect(reading.cursor).toBe(0);
        expect(reading.pending).toEqual([]);
        expect(reading.tail).toBe(-1);
    });

    it('says no when an object or a list is in it', () => {
        expect(isSimpleList(readingFor('[1, {"a": 1}]'))).toBe(false);
        expect(isSimpleList(readingFor('[1, [2]]'))).toBe(false);
        expect(isSimpleList(readingFor('[]'))).toBe(true);
    });
});
