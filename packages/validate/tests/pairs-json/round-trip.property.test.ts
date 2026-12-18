import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { nestingOfPairs, pairsOfJson } from '../../src/index.js';
import type { WrittenPair } from '../../src/pairs-json/json-pair.js';
import { FUZZ } from '../support/fuzz.js';
import { expectedPair, NESTINGS, tableArbitrary } from '../support/pair-arbitraries.js';
import { mutated, mutationsArbitrary } from '../support/pair-mutations.js';
import { written } from '../support/pair-rows.js';

const INDENTS = ['    ', '\t', '  '];

/** Rows a table shows: the one with no key, value or description is not. */
function shown(rows: readonly WrittenPair[]): WrittenPair[] {
    return rows.filter((row) => row.key !== '' || row.value !== '' || row.description !== '');
}

describe.each(NESTINGS)('G1: the rows written and read again, in the style %s', (nesting) => {
    it('come back the same, in the same order', async () => {
        await fc.assert(
            fc.property(tableArbitrary, fc.constantFrom(...INDENTS), (rows, indent) => {
                const back = pairsOfJson(written(rows, nesting, indent), nesting);

                expect(back?.pairs).toEqual(shown(rows).map(expectedPair));
            }),
            FUZZ,
        );
    });
});

describe('G1: the rows written in the style they ask for', () => {
    it('come back the same, and no template is written as an object', async () => {
        await fc.assert(
            fc.property(tableArbitrary, (rows) => {
                const nesting = nestingOfPairs(rows);
                const text = written(rows, nesting);

                expect(pairsOfJson(text, nesting)?.pairs).toEqual(shown(rows).map(expectedPair));

                if (
                    rows.every((row) => !row.value.startsWith('{"') && !row.value.startsWith('['))
                ) {
                    expect(nesting).not.toBe('json');
                }
            }),
            FUZZ,
        );
    });
});

describe.each(NESTINGS)('G2 and G3: a text that changes, in the style %s', (nesting) => {
    it('reads whole or not at all, and what it reads writes back to the same rows', async () => {
        await fc.assert(
            fc.property(tableArbitrary, mutationsArbitrary, (rows, mutations) => {
                const text = mutated(written(rows, nesting), mutations);
                const first = pairsOfJson(text, nesting);

                if (first !== null) {
                    expect(pairsOfJson(written(first.pairs, nesting), nesting)?.pairs).toEqual(
                        first.pairs,
                    );
                }
            }),
            FUZZ,
        );
    });

    it('reads whole or not at all at every place it can be cut', async () => {
        await fc.assert(
            fc.property(tableArbitrary, (rows) => {
                const text = written(rows, nesting);

                for (let end = 0; end <= text.length; end += 1) {
                    const first = pairsOfJson(text.slice(0, end), nesting);

                    if (first !== null) {
                        expect(pairsOfJson(written(first.pairs, nesting), nesting)?.pairs).toEqual(
                            first.pairs,
                        );
                    }
                }
            }),
            { ...FUZZ, numRuns: 500 },
        );
    });
});
