import type { ASTNode } from 'graphql';

import { locOf, spanOf } from './parsed-node.js';
import type { TextEdit } from './text-edits.js';
import { HORIZONTAL, IGNORED, skipBack, skipForward } from './text-lines.js';
import { tokenAfter, tokenBefore } from './tokens-around.js';

type Range = { start: number; end: number };

/** An item with a kept one after it goes with the separator that follows it. */
function removalBeforeNext(text: string, { start, end }: Range): TextEdit {
    return { start, end: skipForward(text, end, IGNORED), text: '' };
}

/** An item with none kept after it goes with the separator that precedes it. */
function removalAfterPrevious(text: string, { start, end }: Range): TextEdit {
    return { start: skipBack(text, start, IGNORED), end, text: '' };
}

/** A list left empty goes with its parentheses and the blank before them: `query ($a: Int) {` → `query {`. */
function parenthesesRemoval(text: string, items: readonly ASTNode[]): TextEdit {
    const { first, last } = spanOf(items);
    const open = tokenBefore(first.startToken);
    const close = tokenAfter(last.endToken);

    return { start: skipBack(text, open.start, HORIZONTAL), end: close.end, text: '' };
}

/**
 * Takes items out of a list in parentheses — arguments, variable definitions — with their commas,
 * and the parentheses too when nothing is left in them.
 */
export function listRemovals(
    text: string,
    items: readonly ASTNode[],
    removed: ReadonlySet<ASTNode>,
): TextEdit[] {
    const gone = items.filter((item) => removed.has(item));
    const kept = items.filter((item) => !removed.has(item));

    if (gone.length === 0) {
        return [];
    }

    if (kept.length === 0) {
        return [parenthesesRemoval(text, items)];
    }

    return gone.map((item) => {
        const range = locOf(item);

        return kept.some((other) => locOf(other).start > range.start)
            ? removalBeforeNext(text, range)
            : removalAfterPrevious(text, range);
    });
}
