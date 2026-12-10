import type { SelectionNode, SelectionSetNode } from 'graphql';

import type { FieldPath } from '../tree/field-path.js';
import { spanOf } from './parsed-node.js';
import { isFieldNamed, matchesStep } from './step-match.js';

/** A stretch of the query to cut. */
export type TextRange = { start: number; end: number };

/**
 * What unmarking a field cuts: runs of selections that sit side by side in one set, cut as one
 * so their separators never overlap, and every selection that goes.
 */
export type Pruning = { runs: TextRange[]; removed: SelectionNode[] };

const NOTHING: Pruning = { runs: [], removed: [] };

/** The removed selections of a set grouped into runs of neighbours. */
function runsOf(
    selections: readonly SelectionNode[],
    gone: ReadonlySet<SelectionNode>,
): TextRange[] {
    const groups = selections.reduce<SelectionNode[][]>((runs, selection, index) => {
        const previous = selections[index - 1];
        const last = runs.at(-1);

        if (!gone.has(selection)) {
            return runs;
        }

        if (previous !== undefined && gone.has(previous) && last !== undefined) {
            last.push(selection);

            return runs;
        }

        return [...runs, [selection]];
    }, []);

    return groups.map((group) => {
        const { first, last } = spanOf(group);

        return { start: first.start, end: last.end };
    });
}

/** What goes inside one selection; `undefined` when the selection goes whole. */
function childPruning(
    selection: SelectionNode,
    parents: FieldPath,
    name: string,
): Pruning | undefined {
    const [step, ...rest] = parents;

    if (step === undefined) {
        return isFieldNamed(selection, name) ? undefined : NOTHING;
    }

    if (!matchesStep(selection, step) || selection.selectionSet === undefined) {
        return NOTHING;
    }

    return setPruning(selection.selectionSet, rest, name);
}

/**
 * What goes from a set when the field `name` below `parents` goes, every alias of it and every
 * way to it included. `undefined` when nothing would be left in the set: GraphQL has no empty set,
 * so the field or the operation that owns it goes too.
 */
export function setPruning(
    set: SelectionSetNode,
    parents: FieldPath,
    name: string,
): Pruning | undefined {
    const children = set.selections.map((selection) => ({
        selection,
        pruning: childPruning(selection, parents, name),
    }));
    const gone = new Set(
        children.flatMap(({ selection, pruning }) => (pruning === undefined ? [selection] : [])),
    );
    const nested = children.flatMap(({ pruning }) => (pruning === undefined ? [] : [pruning]));

    if (gone.size === set.selections.length) {
        return undefined;
    }

    return {
        runs: [...runsOf(set.selections, gone), ...nested.flatMap(({ runs }) => runs)],
        removed: [...gone, ...nested.flatMap(({ removed }) => removed)],
    };
}
