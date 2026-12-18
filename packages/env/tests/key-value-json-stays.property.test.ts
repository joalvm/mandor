import { matchedRequestLines, type RequestLine } from '@mandor/schema';
import { jsonOfPairs, pairsOfJson, type PairNesting, type WrittenPair } from '@mandor/validate';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { shownPairsOf } from '../src/components/key-value-json/key-value-json-pairs.js';

/** A fixed seed, so a property does not turn red without a change in the code. */
const FUZZ = { numRuns: 2_000, seed: 20_261_218 };

const KEYS = ['a', 'b', 'page', 'a[b]', 'a.b', 'a[b][c]', 'x y', ''];
const VALUES = ['', '1', 'true', 'null', '{"b":1}', '[1,2]', 'x&y', '{{v}}', ' ', 'two\nlines'];
const DESCRIPTIONS = ['', 'uno', 'one\ntwo', 'a\r\nb'];
const NESTINGS: readonly PairNesting[] = ['brackets', 'dots', 'json'];

const writtenArbitrary: fc.Arbitrary<WrittenPair[]> = fc.array(
    fc.record({
        description: fc.constantFrom(...DESCRIPTIONS),
        enabled: fc.boolean(),
        key: fc.constantFrom(...KEYS),
        quoted: fc.boolean(),
        value: fc.constantFrom(...VALUES),
    }),
    { maxLength: 8 },
);

const linesArbitrary: fc.Arbitrary<RequestLine[]> = fc.array(
    fc.record({
        description: fc.constantFrom(undefined, ...DESCRIPTIONS),
        enabled: fc.boolean(),
        key: fc.constantFrom(...KEYS),
        meta: fc.constantFrom(undefined, { type: 'string' as const }),
        required: fc.constantFrom(undefined, true),
        value: fc.constantFrom(...VALUES),
    }),
    { maxLength: 8 },
);

describe('the text of the JSON view once the owner writes the rows it said', () => {
    // The view keeps a text of the person's own only while the rows still say what it said. If
    // the rows it hands over came back saying anything else, the text would be thrown away and
    // drawn again from the rows, with the cursor somewhere else, in the middle of typing.
    it('is still what the rows say, whatever the text, its style and the rows it replaced', async () => {
        await fc.assert(
            fc.property(
                writtenArbitrary,
                fc.constantFrom(...NESTINGS),
                linesArbitrary,
                linesArbitrary,
                (written, nesting, before, gone) => {
                    const text = jsonOfPairs(written, { indent: '  ', nesting });
                    const reading = pairsOfJson(text, nesting);

                    expect(reading).not.toBeNull();

                    const said = reading?.pairs ?? [];
                    const after = matchedRequestLines(said, before, gone).lines;

                    expect(shownPairsOf(after)).toEqual(said);
                },
            ),
            FUZZ,
        );
    });
});
