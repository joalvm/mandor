import { createScanner } from 'jsonc-parser';

import { maskedTemplates } from '../template-mask/template-mask.js';
import { PAIR_KIND, SPACING_KINDS } from './pair-kinds.js';
import type { PairContext } from './pair-reading.js';
import { normalizedBreaks } from './pair-text.js';

/** `*`, the backslashes already between it and the `/`, and the `/`: what would close a comment. */
const CLOSING = /\*(\\*)\//gu;

/** The same with one backslash more: what the writer made of it. */
const ESCAPED = /\*\\(\\*)\//gu;

/** Where a text starts like a row of a commented line: the kinds of its first token. */
const STARTERS: Readonly<Record<PairContext, ReadonlySet<number>>> = {
    document: new Set([PAIR_KIND.openBrace]),
    list: new Set([
        PAIR_KIND.string,
        PAIR_KIND.number,
        PAIR_KIND.trueValue,
        PAIR_KIND.falseValue,
        PAIR_KIND.nullValue,
        PAIR_KIND.openBrace,
        PAIR_KIND.openBracket,
    ]),
    object: new Set([PAIR_KIND.string, PAIR_KIND.lineComment]),
};

/** A line of a description as the text inside a block comment: `*\/` stands where `*\/` was, and so on. */
function escapedLine(line: string): string {
    return line.replace(CLOSING, '*\\$1/');
}

/** The block comments that say a description, one for each of its lines; nothing for no description. */
export function descriptionBlocks(description: string): string[] {
    if (description === '') {
        return [];
    }

    return normalizedBreaks(description)
        .split('\n')
        .map((line) => `/* ${escapedLine(line)} */`);
}

/** What a block comment says: one space off each end, the escape undone, every break a `\n`. */
export function blockPiece(comment: string): string {
    const inner = normalizedBreaks(comment.slice(2, -2));
    const start = inner.startsWith(' ') ? inner.slice(1) : inner;
    const end = start.endsWith(' ') ? start.slice(0, -1) : start;

    return end.replace(ESCAPED, '*$1/');
}

/** What a line of a block of `//` says: the text after the slashes, a space off the start. */
export function linePiece(raw: string): string {
    return raw.startsWith(' ') ? raw.slice(1) : raw;
}

/**
 * Whether a commented line starts like a row of the place it is in: a key, or a comment, inside an
 * object; any value inside a list; the brace of an object around the document. Only what starts
 * like a row is tried as one.
 */
export function startsLikeRow(raw: string, context: PairContext): boolean {
    const scanner = createScanner(maskedTemplates(raw), false);
    let kind: number = scanner.scan();

    while (SPACING_KINDS.has(kind)) {
        kind = scanner.scan();
    }

    return STARTERS[context].has(kind);
}
