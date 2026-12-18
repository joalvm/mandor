import type { RequestLine } from '@mandor/schema';
import { readablePairs, type JsonPair, type WrittenPair } from '@mandor/validate';

/** The rows of a table as the JSON view writes them: a row typed as a string keeps its quotes. */
export function writtenPairsOf(lines: readonly RequestLine[]): WrittenPair[] {
    return lines.map((line) => ({
        description: line.description ?? '',
        enabled: line.enabled,
        key: line.key,
        quoted: line.meta?.type === 'string',
        value: line.value,
    }));
}

/** The rows a reader gives back for the rows of a table once they are written as text. */
export function shownPairsOf(lines: readonly RequestLine[]): JsonPair[] {
    return readablePairs(writtenPairsOf(lines));
}

/** Whether two lists of rows say the same: key, value, switch and description, in the same order. */
export function sameJsonPairs(first: readonly JsonPair[], second: readonly JsonPair[]): boolean {
    return (
        first.length === second.length &&
        first.every((pair, index) => {
            const other = second[index];

            return (
                other?.key === pair.key &&
                pair.value === other.value &&
                pair.enabled === other.enabled &&
                pair.description === other.description
            );
        })
    );
}
