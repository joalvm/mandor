import type { PairLayout } from './json-pair.js';
import { nameAt, runName, type PairEntry } from './pair-entry.js';
import { leafItems } from './pair-leaf-items.js';
import { withCommas } from './pair-row-lines.js';
import { runsOf } from './pair-runs.js';
import { stringLiteral } from './pair-text.js';

/** Where the members of an object stand: the depth of the names they are read from, and the level of the lines. */
type Place = { depth: number; layout: PairLayout; level: number };

/** An object holding the items, closed on its own line; `head` is what comes before its brace. */
function braced(head: string, items: readonly string[][], place: Place): string[] {
    const pad = place.layout.indent.repeat(place.level);

    return [`${pad}${head}{`, ...withCommas(items), `${pad}}`];
}

/** Whether the names at `depth` are the positions of a list of objects: 0, 1, 2… each with something after it. */
function isPositional(groups: readonly PairEntry[][], depth: number): boolean {
    return groups.every((group, position) =>
        group.every(
            (entry) => nameAt(entry, depth) === String(position) && entry.path.length > depth + 1,
        ),
    );
}

/** One element of a list of objects for each position: the rows of the position, an object. */
function elementItems(groups: readonly PairEntry[][], place: Place): string[][] {
    const inside = { ...place, depth: place.depth + 1, level: place.level + 1 };

    return groups.map((group) => braced('', objectItems(group, inside), place));
}

/** Rows whose names go on past the depth under one name: an object, or a list of objects when the names are positions. */
function nestedItem(name: string, entries: readonly PairEntry[], place: Place): string[] {
    const pad = place.layout.indent.repeat(place.level);
    const head = `${stringLiteral(name)}: `;
    const groups = runsOf(entries, (entry) => nameAt(entry, place.depth + 1));
    const deeper = { ...place, depth: place.depth + 1, level: place.level + 1 };

    if (isPositional(groups, place.depth + 1)) {
        return [`${pad}${head}[`, ...withCommas(elementItems(groups, deeper)), `${pad}]`];
    }

    return braced(head, objectItems(entries, deeper), place);
}

/**
 * The items of the members an object holds, from the names at `depth`: rows under the same name,
 * one after another, are one member or a list of them; rows that go on past that name are an object.
 */
export function objectItems(entries: readonly PairEntry[], place: Place): string[][] {
    const { depth, layout, level } = place;

    return runsOf(entries, (entry) => nameAt(entry, depth)).flatMap((group) => {
        const name = runName(group, depth);

        return runsOf(group, (entry) => entry.path.length > depth + 1).flatMap((run) =>
            run.some((entry) => entry.path.length > depth + 1)
                ? [nestedItem(name, run, place)]
                : leafItems(name, run, level, layout),
        );
    });
}
