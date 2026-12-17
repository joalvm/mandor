import type { PairLayout, WrittenPair } from './json-pair.js';
import { entryOf, isShownPair } from './pair-entry.js';
import { objectItems } from './pair-object-items.js';
import { withCommas } from './pair-row-lines.js';

/**
 * The text of the JSON view for the rows of a table, the way the layout shows them: one object,
 * every row a member with its description above it, a row that is off as a line of comment. The
 * rows come back from `pairsOfJson` exactly as they went in.
 */
export function jsonOfPairs(pairs: readonly WrittenPair[], layout: PairLayout): string {
    const entries = pairs.filter(isShownPair).map((pair) => entryOf(pair, layout));

    if (entries.length === 0) {
        return '{}';
    }

    return ['{', ...withCommas(objectItems(entries, { depth: 0, layout, level: 1 })), '}'].join(
        '\n',
    );
}
