import type { JsonPair, PairNesting } from './json-pair.js';
import { nestedValue } from './pair-json-value.js';
import { splitKey } from './pair-path.js';

/**
 * The style that shows these rows as they are: brackets when a key nests with them, json when a
 * value is an object, brackets when neither. Dots are never chosen: `a.b` is also a name, and a
 * table cannot tell the two apart.
 */
export function nestingOfPairs(pairs: readonly JsonPair[]): PairNesting {
    if (pairs.some((pair) => splitKey(pair.key, 'brackets').names.length > 1)) {
        return 'brackets';
    }

    return pairs.some((pair) => nestedValue(pair.value)) ? 'json' : 'brackets';
}
