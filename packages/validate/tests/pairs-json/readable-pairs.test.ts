import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { jsonOfPairs, pairsOfJson, readablePairs } from '../../src/index.js';
import { FUZZ } from '../support/fuzz.js';
import { NESTINGS, tableArbitrary } from '../support/pair-arbitraries.js';
import { pair } from '../support/pair-rows.js';

describe('the rows a reader gives back for some rows', () => {
    it('leaves out the row a table has half written, and no other', () => {
        expect(
            readablePairs([
                pair('', ''),
                pair('', '', { description: 'nota' }),
                pair('', '1'),
                pair('a', '', { enabled: false }),
            ]),
        ).toEqual([
            pair('', '', { description: 'nota' }),
            pair('', '1'),
            pair('a', '', { enabled: false }),
        ]);
    });

    it('writes every break of a description as the editor does', () => {
        expect(
            readablePairs([pair('a', '1', { description: 'uno\r\ndos\runo\u2028dos\u2029tres' })]),
        ).toEqual([pair('a', '1', { description: 'uno\ndos\nuno\ndos\ntres' })]);
    });

    it('drops what only the writer reads', () => {
        expect(readablePairs([{ ...pair('a', '1'), quoted: true }])).toEqual([pair('a', '1')]);
    });

    it.each(NESTINGS)(
        'is what the text of the rows says when it is read, in the style %s',
        async (nesting) => {
            await fc.assert(
                fc.property(tableArbitrary, (rows) => {
                    const text = jsonOfPairs(rows, { indent: '    ', nesting });

                    expect(pairsOfJson(text, nesting)?.pairs).toEqual(readablePairs(rows));
                }),
                FUZZ,
            );
        },
    );
});
