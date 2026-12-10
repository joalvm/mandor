import type { FieldNode, InlineFragmentNode, SelectionNode, SelectionSetNode } from 'graphql';

import type { FieldPath } from '../tree/field-path.js';
import { chainLines, renderChain, type ChainField, type ChainLine } from './chain-lines.js';
import { locOf, spanOf } from './parsed-node.js';
import { fieldsNamed, isTypename, matchesStep } from './step-match.js';
import type { TextEdit } from './text-edits.js';
import type { TextLayout } from './text-layout.js';
import { HORIZONTAL, indentAt, isMadeOf, lineEndOf, lineStartOf, skipBack } from './text-lines.js';

/** What an insertion reads: the query, how it is laid out and the field the chain ends in. */
export type InsertionContext = { text: string; layout: TextLayout; field: ChainField };

/** The edits that bring a field into a set, or the field when it was already there. */
export type Insertion = { edits: TextEdit[]; found: FieldNode | undefined };

/** A new sibling takes the indentation of the last one when it opens its line, else one unit past the set's. */
function siblingIndent(context: InsertionContext, set: SelectionSetNode, start: number): string {
    const { text, layout } = context;

    return isMadeOf(text, lineStartOf(text, start), start, HORIZONTAL)
        ? indentAt(text, start)
        : indentAt(text, locOf(set).start) + layout.unit;
}

/** A set that holds only `__typename` loses it to its first real field. */
function typenameEdit(
    context: InsertionContext,
    set: SelectionSetNode,
    lines: readonly ChainLine[],
): TextEdit {
    const { first, last } = spanOf(set.selections);
    const indent = siblingIndent(context, set, first.start);

    return {
        start: first.start,
        end: last.end,
        text: renderChain(lines, indent, context.layout).slice(indent.length),
    };
}

/**
 * New selections go last in their set, on a line of their own, after any comment that closes the
 * line of the last one. A set closed on that same line is broken open so its brace gets a line too.
 */
function appendEdit(
    context: InsertionContext,
    set: SelectionSetNode,
    lines: readonly ChainLine[],
): TextEdit {
    const { text, layout } = context;
    const { last } = spanOf(set.selections);
    const brace = locOf(set).end - 1;
    const chain = layout.eol + renderChain(lines, siblingIndent(context, set, last.start), layout);

    if (lineStartOf(text, brace) > last.end) {
        const end = lineEndOf(text, last.end);

        return { start: end, end, text: chain };
    }

    return {
        start: skipBack(text, brace, HORIZONTAL),
        end: brace,
        text: chain + layout.eol + indentAt(text, locOf(set).start),
    };
}

function newSelections(
    context: InsertionContext,
    set: SelectionSetNode,
    parents: FieldPath,
): TextEdit {
    const lines = chainLines(parents, context.field);

    return set.selections.every(isTypename)
        ? typenameEdit(context, set, lines)
        : appendEdit(context, set, lines);
}

/** A field written without a set, though the path goes on below it, gets one. */
function selectionSetEdit(
    context: InsertionContext,
    field: FieldNode | InlineFragmentNode,
    parents: FieldPath,
): TextEdit {
    const { text, layout } = context;
    const { start, end } = locOf(field);
    const indent = indentAt(text, start);
    const inner = renderChain(chainLines(parents, context.field), indent + layout.unit, layout);

    return { start: end, end, text: ` {${layout.eol}${inner}${layout.eol}${indent}}` };
}

/**
 * Brings the field `name`, under `parents`, into a set: whatever part of the chain is missing is
 * added, the first selection of each step followed when there are several. A field already there,
 * under any alias, is found and not repeated.
 */
export function insertionIn(
    context: InsertionContext,
    set: SelectionSetNode,
    parents: FieldPath,
    name: string,
): Insertion {
    const [step, ...rest] = parents;

    if (step === undefined) {
        const [found] = fieldsNamed(set, name);

        return found === undefined
            ? { edits: [newSelections(context, set, [])], found }
            : { edits: [], found };
    }

    const match = set.selections.find(
        (selection: SelectionNode): selection is FieldNode | InlineFragmentNode =>
            matchesStep(selection, step),
    );

    if (match === undefined) {
        return { edits: [newSelections(context, set, parents)], found: undefined };
    }

    if (match.selectionSet === undefined) {
        return { edits: [selectionSetEdit(context, match, rest)], found: undefined };
    }

    return insertionIn(context, match.selectionSet, rest, name);
}
