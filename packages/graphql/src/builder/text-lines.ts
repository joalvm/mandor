/** Blanks inside one line. */
export const HORIZONTAL: ReadonlySet<string> = new Set([' ', '\t']);

/** What sits between two items of a list on one line: blanks and the commas GraphQL ignores. */
export const SEPARATORS: ReadonlySet<string> = new Set([' ', '\t', ',']);

/** Everything GraphQL ignores between two tokens, comments aside. */
export const IGNORED: ReadonlySet<string> = new Set([' ', '\t', ',', '\r', '\n', '﻿']);

/** Where the line that holds `offset` begins. */
export function lineStartOf(text: string, offset: number): number {
    let start = offset;

    while (start > 0 && text.charAt(start - 1) !== '\n') {
        start -= 1;
    }

    return start;
}

/** Where the line after the one that holds `offset` begins, or the end of the text. */
export function nextLineStartOf(text: string, offset: number): number {
    const newline = text.indexOf('\n', offset);

    return newline === -1 ? text.length : newline + 1;
}

/** Where the line that holds `offset` ends, before its `\r\n` or `\n`. */
export function lineEndOf(text: string, offset: number): number {
    const newline = text.indexOf('\n', offset);
    const end = newline === -1 ? text.length : newline;

    if (text.charAt(end - 1) === '\r') {
        return end - 1;
    }

    return end;
}

/** The first offset from `offset` on that is not one of `characters`. */
export function skipForward(text: string, offset: number, characters: ReadonlySet<string>): number {
    let end = offset;

    while (characters.has(text.charAt(end))) {
        end += 1;
    }

    return end;
}

/** The first offset from `offset` back that has none of `characters` right before it. */
export function skipBack(text: string, offset: number, characters: ReadonlySet<string>): number {
    let start = offset;

    while (characters.has(text.charAt(start - 1))) {
        start -= 1;
    }

    return start;
}

/** The blanks that open the line holding `offset`. */
export function indentAt(text: string, offset: number): string {
    const start = lineStartOf(text, offset);

    return text.slice(start, skipForward(text, start, HORIZONTAL));
}

/** True when the text between `start` and `end` is made only of `characters`. */
export function isMadeOf(
    text: string,
    start: number,
    end: number,
    characters: ReadonlySet<string>,
): boolean {
    return skipForward(text, start, characters) >= end;
}
