import type { PairLayout, WrittenPair } from './json-pair.js';
import { nestedValue } from './pair-json-value.js';
import { splitKey } from './pair-path.js';

/**
 * A row about to be written: the names its key is made of, whether the key ends in the `[]` of a
 * list, and whether its value is shown as an object.
 */
export type PairEntry = {
    list: boolean;
    opaque: boolean;
    pair: WrittenPair;
    path: readonly string[];
};

/** The row, with what the layout makes of it. */
export function entryOf(pair: WrittenPair, layout: PairLayout): PairEntry {
    const { list, names } = splitKey(pair.key, layout.nesting);

    return {
        list,
        opaque: layout.nesting === 'json' && pair.quoted !== true && nestedValue(pair.value),
        pair,
        path: names,
    };
}

/** The name an entry has at a depth of its path: empty past the end, which a caller never asks for. */
export function nameAt(entry: PairEntry, depth: number): string {
    return entry.path.slice(depth, depth + 1).join('');
}

/** The name a run of entries has at a depth: the one its first entry has, since a run is made of one name. */
export function runName(run: readonly PairEntry[], depth: number): string {
    return run
        .slice(0, 1)
        .map((entry) => nameAt(entry, depth))
        .join('');
}

/** A row with no key, no value and no description is the one a table has half written: it is not shown. */
export function isShownPair(pair: WrittenPair): boolean {
    return pair.key !== '' || pair.value !== '' || pair.description !== '';
}
