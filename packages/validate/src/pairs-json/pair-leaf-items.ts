import type { PairLayout } from './json-pair.js';
import type { PairEntry } from './pair-entry.js';
import { runsOf } from './pair-runs.js';
import { rowLines, withCommas } from './pair-row-lines.js';
import { scalarLiteral, stringLiteral } from './pair-text.js';

/** How many rows of a run are on: two or more make a list, one is just a row with its alternatives off. */
const LIST_AT = 2;

function isInline(run: readonly PairEntry[]): boolean {
    return run.every((entry) => entry.pair.enabled && entry.pair.description === '');
}

/** A list of values under a name: on one line when nothing in it needs a line of its own. */
function listItem(
    name: string,
    run: readonly PairEntry[],
    depth: number,
    layout: PairLayout,
): string[] {
    const pad = layout.indent.repeat(depth);
    const head = `${pad}${stringLiteral(name)}: [`;

    if (isInline(run)) {
        const values = run.map((entry) => scalarLiteral(entry.pair.value, entry.pair.quoted));

        return [`${head}${values.join(', ')}]`];
    }

    const elements = run.map((entry) => rowLines(entry, null, depth + 1, layout));

    return [head, ...withCommas(elements), `${pad}]`];
}

/** One run of rows that is not cut by a value shown as an object: a list when two are on, rows of their own otherwise. */
function plainItems(
    name: string,
    run: readonly PairEntry[],
    depth: number,
    layout: PairLayout,
): string[][] {
    const on = run.filter((entry) => entry.pair.enabled).length;

    return on >= LIST_AT
        ? [listItem(name, run, depth, layout)]
        : run.map((entry) => rowLines(entry, name, depth, layout));
}

/**
 * The items of the rows that stand one after another under the same name and hold a value, not an
 * object. A value shown as an object cuts the run: it is a member of its own, never a list element.
 */
export function leafItems(
    name: string,
    entries: readonly PairEntry[],
    depth: number,
    layout: PairLayout,
): string[][] {
    return runsOf(entries, (entry) => entry.opaque).flatMap((run) =>
        run.some((entry) => entry.opaque)
            ? run.map((entry) => rowLines(entry, name, depth, layout))
            : plainItems(name, run, depth, layout),
    );
}
