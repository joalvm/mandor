import { blockPiece, linePiece, startsLikeRow } from './pair-comments.js';
import { COMMENT_KINDS, PAIR_KIND } from './pair-kinds.js';
import {
    consumeToken,
    currentToken,
    failAt,
    joinedDescription,
    readingOf,
    settledPending,
    tokenAfter,
    type BodyContext,
    type PairFrame,
    type PairReading,
} from './pair-reading.js';
import { scanPairs, type PairFault, type PairToken } from './pair-tokens.js';
import { UnreadablePairs } from './unreadable-pairs.js';

/** Reads the members or the elements a frame holds, up to its closer; the reader of the bodies hands itself over. */
export type BodyReader = (
    reading: PairReading,
    frame: PairFrame<BodyContext>,
    closer: number,
) => void;

/**
 * The next token that is not a comment. The comments on the way are the text of the rows: the
 * description of the row that comes, of the row they follow on their line, or the rows a block of
 * `//` lines turns off.
 */
export function significantToken(
    reading: PairReading,
    frame: PairFrame,
    readBody: BodyReader,
): PairToken {
    let token = currentToken(reading);

    while (COMMENT_KINDS.has(token.kind)) {
        takeComment(reading, frame, token, readBody);
        token = currentToken(reading);
    }

    return token;
}

/**
 * The next token that is not a comment, with every comment on the way as a piece of description.
 * `rows` is the body the token starts a member or an element of, when it is inside a value that
 * holds no rows of its own: a line there that turns a row off has nowhere to keep it, so the text
 * is refused instead of the row ending up as the description of another one.
 */
export function plainToken(reading: PairReading, rows?: BodyContext): PairToken {
    let token = currentToken(reading);

    while (COMMENT_KINDS.has(token.kind)) {
        if (rows !== undefined && turnsOffRow(token, rows)) {
            failAt(token, true);
        }

        reading.pending.push(pieceOf(token));
        consumeToken(reading);
        token = currentToken(reading);
    }

    return token;
}

function turnsOffRow(token: PairToken, rows: BodyContext): boolean {
    return (
        token.kind === PAIR_KIND.lineComment &&
        token.own &&
        startsLikeRow(token.text.slice(2), rows)
    );
}

function pieceOf(token: PairToken): string {
    return token.kind === PAIR_KIND.blockComment
        ? blockPiece(token.text)
        : linePiece(token.text.slice(2));
}

function takeComment(
    reading: PairReading,
    frame: PairFrame,
    token: PairToken,
    readBody: BodyReader,
): void {
    const last = reading.rows.at(-1);

    if (token.line === reading.tail && last !== undefined) {
        const { tail } = reading;

        last.description = joinedDescription(last.description, pieceOf(token));
        consumeToken(reading);
        reading.tail = tail;

        return;
    }

    if (token.kind === PAIR_KIND.lineComment && token.own) {
        readBlock(reading, frame, readBody);

        return;
    }

    reading.pending.push(pieceOf(token));
    consumeToken(reading);
}

/** The lines of the block of `//` comments that starts at the reading, one per line, past the slashes. */
function blockLines(reading: PairReading): string[] {
    const found: string[] = [];
    let token = currentToken(reading);

    while (token.kind === PAIR_KIND.lineComment && token.own && lineAfter(found, token, reading)) {
        found.push(token.text.slice(2));
        consumeToken(reading);
        token = currentToken(reading);
    }

    return found;
}

/** Whether a token stands on the line right after the last one found: a block is lines in a row. */
function lineAfter(found: readonly string[], token: PairToken, reading: PairReading): boolean {
    const before = tokenAfter(reading, -1);

    return found.length === 0 || token.line === before.line + 1;
}

/** Whether the frame is a body, which the reader of bodies reads: the document around it is read by its brace. */
function isBodyFrame(frame: PairFrame): frame is PairFrame<BodyContext> {
    return frame.context !== 'document';
}

/** What a text the scanner stopped at says: more text could still close an open comment, nothing mends the rest. */
const UNFINISHED: Readonly<Record<PairFault, boolean | null>> = {
    incomplete: null,
    invalid: false,
};

/** A block of `//` lines at the reading: the place it is in, and the way back to the reader of bodies. */
type Block = {
    frame: PairFrame;
    lines: readonly string[];
    readBody: BodyReader;
    reading: PairReading;
};

function readBlock(reading: PairReading, frame: PairFrame, readBody: BodyReader): void {
    const block: Block = { frame, lines: blockLines(reading), readBody, reading };
    let from = 0;

    while (from < block.lines.length) {
        from += takenLines(block, from);
    }
}

/**
 * How many lines from `from` are taken: the rows they read as, or the one line that is a
 * description. A line that opens the object around the document and does not read as one is
 * refused: reading it as a description would leave the rows it turns off out of the table.
 */
function takenLines(block: Block, from: number): number {
    const first = block.lines.slice(from, from + 1).join('');
    const rows = startsLikeRow(first, block.frame.context) ? rowLines(block, from) : 0;

    if (rows === 0 && block.frame.context === 'document' && startsLikeRow(first, 'document')) {
        throw new UnreadablePairs(false);
    }

    if (rows === 0) {
        block.reading.pending.push(linePiece(first));
    }

    return Math.max(rows, 1);
}

/** The lines from `from` that read as rows, adding the lines below while the text is unfinished; none if it breaks. */
function rowLines(block: Block, from: number): number {
    for (let to = from; to < block.lines.length; to += 1) {
        const read = tryRows(block, block.lines.slice(from, to + 1).join('\n'));

        if (read !== null) {
            return read ? to + 1 - from : 0;
        }
    }

    return 0;
}

/**
 * Reads the text as the rows of the place it was in, turned off. `true` when it reads whole, and
 * its rows are kept; `false` when it is broken; `null` when it ends where more text could finish it.
 */
function tryRows(block: Block, text: string): boolean | null {
    const scan = scanPairs(text);

    if (scan.fault !== null) {
        return UNFINISHED[scan.fault];
    }

    const sub = readingOf(scan, block.reading.nesting, true);
    const inside = { ...block.frame };

    sub.pending = [...block.reading.pending];

    try {
        readCommented(block, sub, inside);
    } catch (error) {
        return error instanceof UnreadablePairs && error.incomplete ? null : false;
    }

    keepRows(block.reading, sub);
    block.frame.index = inside.index;

    return true;
}

/** Reads the commented text as what its place holds: the rows of a body, or the object around the document. */
function readCommented(block: Block, sub: PairReading, inside: PairFrame): void {
    if (isBodyFrame(inside)) {
        block.readBody(sub, inside, PAIR_KIND.eof);

        return;
    }

    consumeToken(sub);
    block.readBody(sub, { context: 'object', index: 0, path: [] }, PAIR_KIND.closeBrace);

    const rest = plainToken(sub);

    if (rest.kind !== PAIR_KIND.eof) {
        failAt(rest);
    }
}

/** The rows of a commented text, and the descriptions it leaves waiting, join the reading that held it. */
function keepRows(reading: PairReading, sub: PairReading): void {
    reading.nested ||= sub.nested;

    if (sub.rows.length === 0) {
        reading.pending = sub.pending;

        return;
    }

    settledPending(sub);
    reading.rows.push(...sub.rows);
    reading.pending = [];
}
