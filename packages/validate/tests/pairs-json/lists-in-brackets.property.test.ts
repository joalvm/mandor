import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { nestingOfPairs, pairsOfJson } from '../../src/index.js';
import { FUZZ } from '../support/fuzz.js';
import { expectedPair, listTableArbitrary } from '../support/pair-arbitraries.js';
import { mutated, mutationsArbitrary } from '../support/pair-mutations.js';
import { written } from '../support/pair-rows.js';

describe('G1: the rows of lists, positions and objects, written and read again', () => {
    it('come back the same in the style brackets, whatever stands next to what', async () => {
        await fc.assert(
            fc.property(listTableArbitrary, (rows) => {
                const back = pairsOfJson(written(rows, 'brackets'), 'brackets');

                expect(back?.pairs).toEqual(rows.map(expectedPair));
            }),
            FUZZ,
        );
    });

    it('come back the same in the style the rows ask for, and in the other two', async () => {
        await fc.assert(
            fc.property(listTableArbitrary, (rows) => {
                const nesting = nestingOfPairs(rows);

                expect(pairsOfJson(written(rows, nesting), nesting)?.pairs).toEqual(
                    rows.map(expectedPair),
                );
                expect(pairsOfJson(written(rows, 'dots'), 'dots')?.pairs).toEqual(
                    rows.map(expectedPair),
                );
                expect(pairsOfJson(written(rows, 'json'), 'json')?.pairs).toEqual(
                    rows.map(expectedPair),
                );
            }),
            FUZZ,
        );
    });
});

describe('G2 and G3: a text of lists that changes', () => {
    it('reads whole or not at all, and what it reads writes back to the same rows', async () => {
        await fc.assert(
            fc.property(listTableArbitrary, mutationsArbitrary, (rows, mutations) => {
                const first = pairsOfJson(
                    mutated(written(rows, 'brackets'), mutations),
                    'brackets',
                );

                if (first !== null) {
                    expect(
                        pairsOfJson(written(first.pairs, 'brackets'), 'brackets')?.pairs,
                    ).toEqual(first.pairs);
                }
            }),
            FUZZ,
        );
    });
});
