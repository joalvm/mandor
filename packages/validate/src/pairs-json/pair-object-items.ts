import { nameAt, runName, type PairEntry } from './pair-entry.js';
import { leafItems, listItem, type Place } from './pair-leaf-items.js';
import { withCommas } from './pair-row-lines.js';
import { runsOf } from './pair-runs.js';
import { stringLiteral } from './pair-text.js';

/** An object holding the items, closed on its own line; `head` is what comes before its brace. */
function braced(head: string, items: readonly string[][], place: Place): string[] {
    const pad = place.layout.indent.repeat(place.level);

    return [`${pad}${head}{`, ...withCommas(items), `${pad}}`];
}

/** Whether a row ends in `[]` right at a depth: the value of it is an element of a list. */
function isListed(entry: PairEntry, depth: number): boolean {
    return entry.list && entry.path.length === depth + 1;
}

/** Whether a row goes on past a depth: its name there holds something. */
function goesOn(entry: PairEntry, depth: number): boolean {
    return entry.path.length > depth + 1;
}

/**
 * Whether the names at `depth` are the positions of a list: 0, 1, 2… each holding rows that go on,
 * an object, or rows that end in `[]`, a list.
 */
function isPositional(groups: readonly PairEntry[][], depth: number): boolean {
    return groups.every(
        (group, position) =>
            runName(group, depth) === String(position) &&
            (group.every((entry) => isListed(entry, depth)) ||
                group.every((entry) => goesOn(entry, depth))),
    );
}

/**
 * A list whose elements are the groups of rows at its positions, one after another; `head` is what
 * comes before its bracket. The place is that of the head, and the positions are one name deeper.
 */
function listOfElements(head: string, groups: readonly PairEntry[][], place: Place): string[] {
    const pad = place.layout.indent.repeat(place.level);
    const inside = { ...place, depth: place.depth + 1, level: place.level + 1 };

    return [
        `${pad}${head}[`,
        ...withCommas(groups.map((group) => elementItem(group, inside))),
        `${pad}]`,
    ];
}

/** The element a position holds: a list of simple values, a list of elements, or an object. */
function elementItem(group: readonly PairEntry[], place: Place): string[] {
    if (group.every((entry) => isListed(entry, place.depth))) {
        return listItem(null, group, place.level, place.layout);
    }

    const groups = runsOf(group, (entry) => nameAt(entry, place.depth + 1));

    return isPositional(groups, place.depth + 1)
        ? listOfElements('', groups, place)
        : braced(
              '',
              objectItems(group, { ...place, depth: place.depth + 1, level: place.level + 1 }),
              place,
          );
}

/** Rows whose names go on past the depth under one name: an object, or a list when the names are positions. */
function nestedItem(name: string, entries: readonly PairEntry[], place: Place): string[] {
    const head = `${stringLiteral(name)}: `;
    const groups = runsOf(entries, (entry) => nameAt(entry, place.depth + 1));
    const deeper = { ...place, depth: place.depth + 1, level: place.level + 1 };

    return isPositional(groups, place.depth + 1)
        ? listOfElements(head, groups, place)
        : braced(head, objectItems(entries, deeper), place);
}

/**
 * The items of the members an object holds, from the names at `depth`: rows under the same name,
 * one after another, are one member or a list of them; rows that go on past that name are an object.
 */
export function objectItems(entries: readonly PairEntry[], place: Place): string[][] {
    const { depth } = place;

    return runsOf(entries, (entry) => nameAt(entry, depth)).flatMap((group) => {
        const name = runName(group, depth);

        return runsOf(group, (entry) => goesOn(entry, depth)).flatMap((run) =>
            run.some((entry) => goesOn(entry, depth))
                ? [nestedItem(name, run, place)]
                : leafItems(name, run, place),
        );
    });
}
