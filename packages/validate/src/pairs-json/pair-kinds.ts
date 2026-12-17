/**
 * The kinds of token the scanner of `jsonc-parser` gives, by number. Its `SyntaxKind` is a const
 * enum, which an isolated build cannot read at run time, so its values are said here.
 */
export const PAIR_KIND = {
    blockComment: 13,
    closeBrace: 2,
    closeBracket: 4,
    colon: 6,
    comma: 5,
    eof: 17,
    falseValue: 9,
    lineBreak: 14,
    lineComment: 12,
    nullValue: 7,
    number: 11,
    openBrace: 1,
    openBracket: 3,
    string: 10,
    trivia: 15,
    trueValue: 8,
} as const;

/** The two kinds of comment: the description of a row, or the row turned off. */
export const COMMENT_KINDS: ReadonlySet<number> = new Set([
    PAIR_KIND.lineComment,
    PAIR_KIND.blockComment,
]);

/** The kinds that are a value by themselves. */
export const SCALAR_KINDS: ReadonlySet<number> = new Set([
    PAIR_KIND.string,
    PAIR_KIND.number,
    PAIR_KIND.trueValue,
    PAIR_KIND.falseValue,
    PAIR_KIND.nullValue,
]);

/** The kinds that open an object or a list. */
export const OPEN_KINDS: ReadonlySet<number> = new Set([
    PAIR_KIND.openBrace,
    PAIR_KIND.openBracket,
]);

/** The kinds that are only spacing between the tokens. */
export const SPACING_KINDS: ReadonlySet<number> = new Set([PAIR_KIND.trivia, PAIR_KIND.lineBreak]);
