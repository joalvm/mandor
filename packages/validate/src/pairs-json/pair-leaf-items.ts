import type { PairLayout, PairNesting } from './json-pair.js';
import type { PairEntry } from './pair-entry.js';
import { runsOf } from './pair-runs.js';
import { rowLines, withCommas } from './pair-row-lines.js';
import { scalarLiteral, stringLiteral } from './pair-text.js';

/** Where the members of an object stand: the depth of the names they are read from, and the level of the lines. */
export type Place = { depth: number; layout: PairLayout; level: number };

/** How many rows of a run are on: two or more make a list, one is just a row with its alternatives off. */
const LIST_AT = 2;

/**
 * Whether rows of one name, one after another, fold into a list when they are not marked as one. At
 * the top of the text every style does, since a repeated key is how a list is sent. Inside a
 * bracket the style brackets does not: a list there is the key with `[]`, and a key without it
 * stays the repeated key it is, which a server reads in its own way.
 */
const FOLDS_INSIDE: Readonly<Record<PairNesting, boolean>> = {
    brackets: false,
    dots: true,
    json: true,
};

function isInline(run: readonly PairEntry[]): boolean {
    return run.every((entry) => entry.pair.enabled && entry.pair.description === '');
}

/**
 * A list of values: under a name, or, with no name, as an element of another list. On one line when
 * nothing in it needs a line of its own.
 */
export function listItem(
    name: string | null,
    run: readonly PairEntry[],
    depth: number,
    layout: PairLayout,
): string[] {
    const pad = layout.indent.repeat(depth);
    const head = `${pad}${name === null ? '' : `${stringLiteral(name)}: `}[`;

    if (isInline(run)) {
        const values = run.map((entry) => scalarLiteral(entry.pair.value, entry.pair.quoted));

        return [`${head}${values.join(', ')}]`];
    }

    const elements = run.map((entry) => rowLines(entry, null, depth + 1, layout));

    return [head, ...withCommas(elements), `${pad}]`];
}

/** One run of rows that are not marked as a list and are not cut by a value shown as an object. */
function plainItems(name: string, run: readonly PairEntry[], place: Place): string[][] {
    const { depth, layout, level } = place;
    const on = run.filter((entry) => entry.pair.enabled).length;
    const folds = depth === 0 || FOLDS_INSIDE[layout.nesting];

    return folds && on >= LIST_AT
        ? [listItem(name, run, level, layout)]
        : run.map((entry) => rowLines(entry, name, level, layout));
}

/** One run of rows that are cut by nothing: a list for the rows marked as one, plain rows for the others. */
function plainRuns(name: string, run: readonly PairEntry[], place: Place): string[][] {
    return runsOf(run, (entry) => entry.list).flatMap((marked) =>
        marked.some((entry) => entry.list)
            ? [listItem(name, marked, place.level, place.layout)]
            : plainItems(name, marked, place),
    );
}

/**
 * The items of the rows that stand one after another under the same name and hold a value, not an
 * object. A value shown as an object cuts the run: it is a member of its own, never a list element.
 */
export function leafItems(name: string, entries: readonly PairEntry[], place: Place): string[][] {
    return runsOf(entries, (entry) => entry.opaque).flatMap((run) =>
        run.some((entry) => entry.opaque)
            ? run.map((entry) => rowLines(entry, name, place.level, place.layout))
            : plainRuns(name, run, place),
    );
}
