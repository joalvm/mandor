import { maskedTemplates } from '@mandor/validate';
import { createScanner, format, type Edit, type FormattingOptions } from 'jsonc-parser';

import { codePreferences } from './code-preferences.js';
import { jsoncSyntaxErrors } from './jsonc-diagnostics.js';

/** The layout steps in by the indent the editors type with, so a laid out payload reads as one. */
function layoutOptions(): FormattingOptions {
    const { indentSize, indentWithTabs } = codePreferences();

    return { eol: '\n', insertSpaces: !indentWithTabs, tabSize: indentSize };
}

/** The breaks the scanner of `jsonc-parser` counts as a line. */
const LINE_BREAK = /\r\n|\r|\n/gu;

/**
 * What the scanner of `jsonc-parser` calls a `//` comment and the end of the text, by number:
 * its `SyntaxKind` is a const enum, which an isolated build cannot read at run time.
 */
const LINE_COMMENT = 12;
const END_OF_TEXT = 17;

/** Where each `//` comment of a text ends. */
function lineCommentEnds(text: string): ReadonlySet<number> {
    const scanner = createScanner(text, false);
    const ends = new Set<number>();

    for (let kind: number = scanner.scan(); kind !== END_OF_TEXT; kind = scanner.scan()) {
        if (kind === LINE_COMMENT) {
            ends.add(scanner.getTokenOffset() + scanner.getTokenLength());
        }
    }

    return ends;
}

/**
 * The layout, with the blank lines kept that end a run of `//` lines. A table reads a run of
 * lines as one commented row, and a blank line is where the run stops: collapsed, two runs would
 * join into a row nobody wrote.
 */
function keepingRuns(text: string, edits: readonly Edit[]): Edit[] {
    const ends = lineCommentEnds(text);

    return edits.map((edit) => {
        const gap = text.slice(edit.offset, edit.offset + edit.length);
        const breaks = gap.match(LINE_BREAK)?.length ?? 0;
        const endsRun = ends.has(edit.offset) && text.startsWith('//', edit.offset + edit.length);

        return endsRun && breaks > 1
            ? { ...edit, content: `${'\n'.repeat(breaks)}${edit.content.replace(/^\n/u, '')}` }
            : edit;
    });
}

/**
 * The edits of a layout applied in one pass. A layout is one edit per gap between tokens, and
 * `applyEdits` of the library rebuilds the whole text for each: a megabyte took minutes of a
 * frozen window. The edits of a layout never overlap, so the text is cut once, in order.
 */
function appliedEdits(text: string, edits: readonly Edit[]): string {
    const pieces: string[] = [];
    let at = 0;

    for (const edit of edits.toSorted((one, other) => one.offset - other.offset)) {
        pieces.push(text.slice(at, edit.offset), edit.content);
        at = edit.offset + edit.length;
    }

    pieces.push(text.slice(at));

    return pieces.join('');
}

/**
 * The text laid out, with its comments and templates where they were written: the layout only
 * moves the whitespace between tokens. Templates are masked to be read, and since a mask keeps
 * every offset, the edits computed on it land on the real text untouched. A text that does not
 * parse is left alone — laying it out would carry the error away from where the person left it.
 * A trailing comma is no such error: the layout keeps it where it was, and its mark with it.
 */
export function formattedJsonc(text: string): string | null {
    if (jsoncSyntaxErrors(text).length > 0) {
        return null;
    }

    const masked = maskedTemplates(text);

    return appliedEdits(text, keepingRuns(masked, format(masked, undefined, layoutOptions())));
}
