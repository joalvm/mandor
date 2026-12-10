import type { TextEdit } from './text-edits.js';
import {
    IGNORED,
    isMadeOf,
    lineEndOf,
    lineStartOf,
    nextLineStartOf,
    SEPARATORS,
    skipBack,
    skipForward,
} from './text-lines.js';

type Range = { start: number; end: number };

/**
 * Takes a selection out with the blank that kept it apart, so no empty line stays: its whole
 * lines when it has them to itself, else the blank on one side, the side a brace does not close.
 */
export function selectionRemoval(text: string, { start, end }: Range): TextEdit {
    const lineStart = lineStartOf(text, start);
    const opensLine = isMadeOf(text, lineStart, start, SEPARATORS);

    if (opensLine && isMadeOf(text, end, lineEndOf(text, end), SEPARATORS)) {
        return { start: lineStart, end: nextLineStartOf(text, end), text: '' };
    }

    const before = skipBack(text, start, SEPARATORS);

    if (opensLine || text.charAt(before - 1) === '{') {
        return { start, end: skipForward(text, end, SEPARATORS), text: '' };
    }

    return { start: before, end, text: '' };
}

/** Takes a whole operation out with the blank before it, or the blank after it when it comes first. */
export function operationRemoval(text: string, { start, end }: Range): TextEdit {
    const before = skipBack(text, start, IGNORED);

    if (before > 0) {
        return { start: before, end, text: '' };
    }

    return { start, end: skipForward(text, end, IGNORED), text: '' };
}
