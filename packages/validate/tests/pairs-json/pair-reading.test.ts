import { describe, expect, it } from 'vitest';

import { PAIR_KIND } from '../../src/pairs-json/pair-kinds.js';
import {
    consumeToken,
    currentToken,
    emitRow,
    failAt,
    joinedDescription,
    readingOf,
    settledPending,
    tokenAfter,
} from '../../src/pairs-json/pair-reading.js';
import { scanPairs } from '../../src/pairs-json/pair-tokens.js';
import { UnreadablePairs } from '../../src/pairs-json/unreadable-pairs.js';

function readingFor(text: string, disabled = false) {
    return readingOf(scanPairs(text), 'brackets', disabled);
}

describe('where a reading stands in its tokens', () => {
    it('moves on one token at a time, and finds the end of the text past the last', () => {
        const reading = readingFor('1 2');

        expect(currentToken(reading).text).toBe('1');
        expect(tokenAfter(reading, 1).text).toBe('2');
        expect(tokenAfter(reading, 2).kind).toBe(PAIR_KIND.eof);

        consumeToken(reading);
        consumeToken(reading);

        expect(currentToken(reading).kind).toBe(PAIR_KIND.eof);
    });

    it('remembers the line of the last value, so a comment after it knows whose it is', () => {
        const reading = readingFor('1,\n"a" 2');

        consumeToken(reading);

        expect(reading.tail).toBe(0);

        consumeToken(reading);

        expect(reading.tail).toBe(0);

        consumeToken(reading);

        expect(reading.tail).toBe(-1);

        consumeToken(reading);

        expect(reading.tail).toBe(1);
    });

    it('stops at a token it cannot take: unfinished when that token is the end', () => {
        const reading = readingFor('1');

        expect(() => failAt(currentToken(reading))).toThrow(UnreadablePairs);

        consumeToken(reading);

        expect(() => failAt(currentToken(reading))).toThrow(UnreadablePairs);
        expect(() => failAt(tokenAfter(reading, 5))).toThrow(UnreadablePairs);
    });

    it('tells an unfinished text from a broken one', () => {
        const caught = (text: string): boolean | undefined => {
            try {
                failAt(currentToken(readingFor(text)));
            } catch (error) {
                return error instanceof UnreadablePairs ? error.incomplete : undefined;
            }

            return undefined;
        };

        expect(caught('')).toBe(true);
        expect(caught(']')).toBe(false);
    });
});

describe('the rows a reading finds', () => {
    it('gives a row what waits for it, and the state of the text it was read from', () => {
        const reading = readingFor('');

        reading.pending.push('uno', 'dos');
        emitRow(reading, ['a'], '1', false);
        emitRow(reading, ['b', 'c'], '2', false);

        expect(reading.rows).toEqual([
            { description: 'uno\ndos', enabled: true, key: 'a', value: '1' },
            { description: '', enabled: true, key: 'b[c]', value: '2' },
        ]);
        expect(reading.pending).toEqual([]);
        expect(reading.nested).toBe(true);
    });

    it('turns off the rows of a commented text', () => {
        const reading = readingFor('', true);

        emitRow(reading, ['a'], '1', false);

        expect(reading.rows.map((row) => row.enabled)).toEqual([false]);
        expect(reading.nested).toBe(false);
    });

    it('joins descriptions with a break, and not when one of them is empty', () => {
        expect(joinedDescription('', 'a')).toBe('a');
        expect(joinedDescription('a', 'b')).toBe('a\nb');
        expect(joinedDescription('a', '')).toBe('a\n');
    });

    it('adds what waits at the end to the last row, and leaves it when there is none', () => {
        const none = readingFor('');

        none.pending.push('solo');
        settledPending(none);

        expect(none.rows).toEqual([]);

        const reading = readingFor('');

        emitRow(reading, ['a'], '1', false);
        reading.pending.push('uno', 'dos');
        settledPending(reading);
        settledPending(reading);

        expect(reading.rows.map((row) => row.description)).toEqual(['uno\ndos']);
        expect(reading.pending).toEqual([]);
    });
});
