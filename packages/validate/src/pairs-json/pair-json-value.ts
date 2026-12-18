import { plainToken } from './pair-comment-block.js';
import { compactValue } from './pair-compact-value.js';
import { PAIR_KIND } from './pair-kinds.js';
import { readingOf } from './pair-reading.js';
import { scanPairs, type PairToken } from './pair-tokens.js';

/** What the printer keeps while it walks the tokens of a value: the lines done, the one in hand, how deep it is. */
type Printing = { depth: number; indent: string; line: string; lines: string[] };

/** What a token does to the printing; it says how many tokens after it it took in. */
type Printer = (printing: Printing, token: PairToken, next: PairToken | undefined) => number;

/** Two separators in a text that Monaco takes for line breaks, though JSON does not. */
const LINE_SEPARATORS = /[\u2028\u2029]/u;

const CLOSERS: Readonly<Record<number, number>> = {
    [PAIR_KIND.openBrace]: PAIR_KIND.closeBrace,
    [PAIR_KIND.openBracket]: PAIR_KIND.closeBracket,
};

/**
 * Whether a value is shown as an object in the style json: a text that holds an object with
 * something in it, or a list with an object or a list in it, written as compactly as the wire
 * carries it. Anything else, spaces included, is a text like any other.
 */
export function nestedValue(text: string): boolean {
    const scan = scanPairs(text);

    if (scan.fault !== null || LINE_SEPARATORS.test(text)) {
        return false;
    }

    try {
        const reading = readingOf(scan, 'json', false);
        // A template starts with a brace too, and it is a text: only the token says an object.
        const isObject = plainToken(reading).kind === PAIR_KIND.openBrace;
        const value = compactValue(reading);

        return value.text === text && (isObject ? text !== '{}' : value.nested);
    } catch {
        return false;
    }
}

function startLine(printing: Printing): void {
    printing.lines.push(printing.line);
    printing.line = printing.indent.repeat(printing.depth);
}

function open(printing: Printing, token: PairToken, next: PairToken | undefined): number {
    if (next !== undefined && next.kind === CLOSERS[token.kind]) {
        printing.line += token.text + next.text;

        return 1;
    }

    printing.line += token.text;
    printing.depth += 1;
    startLine(printing);

    return 0;
}

function close(printing: Printing, token: PairToken): number {
    printing.depth -= 1;
    startLine(printing);
    printing.line += token.text;

    return 0;
}

function comma(printing: Printing, token: PairToken): number {
    printing.line += token.text;
    startLine(printing);

    return 0;
}

function colon(printing: Printing): number {
    printing.line += ': ';

    return 0;
}

function plain(printing: Printing, token: PairToken): number {
    printing.line += token.text;

    return 0;
}

const PRINTERS: Readonly<Record<number, Printer>> = {
    [PAIR_KIND.openBrace]: open,
    [PAIR_KIND.openBracket]: open,
    [PAIR_KIND.closeBrace]: close,
    [PAIR_KIND.closeBracket]: close,
    [PAIR_KIND.comma]: comma,
    [PAIR_KIND.colon]: colon,
};

/**
 * The lines a value is shown in: one for each member or element, one level deeper than the one
 * that holds it, an empty object or list on the line of its own. The value must read; the text of
 * every token is kept as written, so a number or a template is never touched.
 */
export function prettyLines(text: string, indent: string): string[] {
    const { tokens } = scanPairs(text);
    const printing: Printing = { depth: 0, indent, line: '', lines: [] };

    let skip = 0;

    tokens.forEach((token, index) => {
        if (skip > 0) {
            skip -= 1;

            return;
        }

        skip = (PRINTERS[token.kind] ?? plain)(printing, token, tokens[index + 1]);
    });

    printing.lines.push(printing.line);

    return printing.lines;
}
