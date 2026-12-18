import type { JsonPair, WrittenPair } from './json-pair.js';
import { isShownPair } from './pair-entry.js';
import { normalizedBreaks } from './pair-text.js';

/**
 * The rows a reader gives back for these rows once they are written as text: the one a table has
 * half written is not shown, and the breaks of a description are the `\n` the editor changes them
 * into. What a caller compares to know that a text still says the rows it holds.
 */
export function readablePairs(pairs: readonly WrittenPair[]): JsonPair[] {
    return pairs.filter(isShownPair).map((pair) => ({
        description: normalizedBreaks(pair.description),
        enabled: pair.enabled,
        key: pair.key,
        value: pair.value,
    }));
}
