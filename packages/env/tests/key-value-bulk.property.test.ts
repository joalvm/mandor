import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
    bulkTextOf,
    linesOfBulk,
    type KeyValueLine,
} from '../src/components/key-value/key-value-line.js';

/** Few characters, the ones a `key:value` text trips on, so the shapes it cannot say come often. */
const SPELLED = fc.string({
    unit: fc.constantFrom('a', 'b', ':', '/', ' ', '\n', '1'),
    maxLength: 6,
});

const LINES = fc
    .array(fc.record({ disabled: fc.boolean(), name: SPELLED, value: SPELLED }), {
        maxLength: 6,
    })
    .map((rows) => rows.map((row, at): KeyValueLine => ({ ...row, id: String(at) })));

const FUZZ = { numRuns: 5_000, seed: 20_261_218 };

describe('the rows the bulk text says', () => {
    it('are the same rows, by reference, whatever they hold, when the text says what it said', async () => {
        await fc.assert(
            fc.property(LINES, (rows) => {
                const { gone, lines } = linesOfBulk(bulkTextOf(rows), rows);

                expect(gone).toEqual([]);
                expect(lines).toHaveLength(rows.length);
                rows.forEach((row, at) => {
                    expect(lines[at]).toBe(row);
                });
            }),
            FUZZ,
        );
    });

    it('leave the rows around the one written over untouched, by reference', async () => {
        await fc.assert(
            fc.property(LINES, fc.nat(), (rows, pick) => {
                fc.pre(rows.length > 0);

                const at = pick % rows.length;
                const spelled = rows.map((row) => bulkTextOf([row]));
                const text = spelled.map((each, place) => (place === at ? 'Z:9' : each)).join('\n');
                const { lines } = linesOfBulk(text, rows);

                expect(lines).toHaveLength(rows.length);
                rows.forEach((row, place) => {
                    if (place !== at) {
                        expect(lines[place]).toBe(row);
                    }
                });
            }),
            FUZZ,
        );
    });
});
