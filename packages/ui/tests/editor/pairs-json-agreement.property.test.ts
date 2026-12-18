import { jsonOfPairs, maskedTemplates, pairsOfJson, type PairNesting } from '@mandor/validate';
import * as fc from 'fast-check';
import { parse } from 'jsonc-parser';
import { describe, expect, it } from 'vitest';

import { jsoncDiagnostics } from '../../src/editor/jsonc-diagnostics.js';
import { formattedJsonc } from '../../src/editor/jsonc-format.js';
import { FUZZ } from '../../../validate/tests/support/fuzz.js';
import { NESTINGS, tableArbitrary } from '../../../validate/tests/support/pair-arbitraries.js';
import { mutated, mutationsArbitrary } from '../../../validate/tests/support/pair-mutations.js';

const INDENTS = ['    ', '\t', '  '];

/**
 * Whether the text, which has no syntax error, is an object or nothing: the two documents the
 * rows can be read from. Any other document is valid JSON the reader refuses, and what marks it
 * is the `check` of the view, not the language of the editor.
 */
function isObjectOrNothing(text: string): boolean {
    const root: unknown = parse(maskedTemplates(text), [], {
        allowEmptyContent: true,
        allowTrailingComma: true,
    });

    return (
        root === undefined || (typeof root === 'object' && root !== null && !Array.isArray(root))
    );
}

function textOf(
    rows: Parameters<typeof jsonOfPairs>[0],
    nesting: PairNesting,
    indent: string,
): string {
    return jsonOfPairs(rows, { indent, nesting });
}

describe.each(NESTINGS)(
    'G4: the marks of the editor and the reader, in the style %s',
    (nesting) => {
        it('agree: the editor marks an error when the reader cannot read, and only then', async () => {
            await fc.assert(
                fc.property(
                    tableArbitrary,
                    mutationsArbitrary,
                    fc.constantFrom(...INDENTS),
                    (rows, mutations, indent) => {
                        const text = mutated(textOf(rows, nesting, indent), mutations);
                        const marked = jsoncDiagnostics(text, 'ignored').length > 0;
                        const reads = pairsOfJson(text, nesting) !== null;

                        expect(reads).toBe(!marked && isObjectOrNothing(text));
                    },
                ),
                FUZZ,
            );
        });

        it('agree at every place the text of a table can be cut', async () => {
            await fc.assert(
                fc.property(tableArbitrary, (rows) => {
                    const text = textOf(rows, nesting, '    ');

                    for (let end = 0; end <= text.length; end += 1) {
                        const half = text.slice(0, end);
                        const marked = jsoncDiagnostics(half, 'ignored').length > 0;

                        expect(pairsOfJson(half, nesting) !== null).toBe(
                            !marked && isObjectOrNothing(half),
                        );
                    }
                }),
                { ...FUZZ, numRuns: 500 },
            );
        });
    },
);

describe.each(NESTINGS)('G5: laying out the text, in the style %s', (nesting) => {
    it('changes no row', async () => {
        await fc.assert(
            fc.property(tableArbitrary, mutationsArbitrary, (rows, mutations) => {
                const text = mutated(textOf(rows, nesting, '    '), mutations);
                const laidOut = formattedJsonc(text);

                if (laidOut !== null) {
                    expect(pairsOfJson(laidOut, nesting)).toEqual(pairsOfJson(text, nesting));
                }
            }),
            FUZZ,
        );
    });

    it('changes no row of a text the table wrote', async () => {
        await fc.assert(
            fc.property(tableArbitrary, fc.constantFrom(...INDENTS), (rows, indent) => {
                const text = textOf(rows, nesting, indent);
                const laidOut = formattedJsonc(text);

                expect(laidOut).not.toBeNull();
                expect(pairsOfJson(laidOut ?? '', nesting)).toEqual(pairsOfJson(text, nesting));
            }),
            FUZZ,
        );
    });
});
