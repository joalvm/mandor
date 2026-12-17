import { jsonOfPairs, pairsOfJson } from '../../src/index.js';
import type { JsonPair, PairNesting } from '../../src/pairs-json/json-pair.js';

/** A row of the table, the way a test says it: a key, a value, and what differs from the usual. */
export function pair(key: string, value = '', rest: Partial<JsonPair> = {}): JsonPair {
    return { description: '', enabled: true, key, value, ...rest };
}

/** The lines of a text, joined the way the editor shows them. */
export function lines(...written: string[]): string {
    return written.join('\n');
}

/** The rows of a text, or nothing when it does not read. */
export function rowsOf(text: string, nesting: PairNesting = 'brackets'): JsonPair[] | null {
    return pairsOfJson(text, nesting)?.pairs ?? null;
}

/** The text of a table, in the style the test names or the usual one, four spaces for an indent unless it says. */
export function written(
    rows: Parameters<typeof jsonOfPairs>[0],
    nesting: PairNesting = 'brackets',
    indent = '    ',
): string {
    return jsonOfPairs(rows, { indent, nesting });
}
