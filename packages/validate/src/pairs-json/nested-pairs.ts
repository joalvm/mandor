import type { JsonPair, PairNesting } from './json-pair.js';
import { nestedValue } from './pair-json-value.js';
import { splitKey } from './pair-path.js';

/**
 * Whether any row sits inside an object, which is when the style of nesting is of any use: a key
 * that nests in brackets or in the style the rows are shown in, or a value that is an object. The
 * rows say it, not the last text read from them: a row turned off inside an object is still one.
 */
export function nestedPairs(pairs: readonly JsonPair[], nesting: PairNesting): boolean {
    return pairs.some(
        (pair) =>
            splitKey(pair.key, 'brackets').names.length > 1 ||
            splitKey(pair.key, nesting).names.length > 1 ||
            nestedValue(pair.value),
    );
}
