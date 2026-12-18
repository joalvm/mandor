import type { JsonPair, PairNesting } from './json-pair.js';
import { PAIR_KIND } from './pair-kinds.js';
import { joinPath } from './pair-path.js';
import type { PairScan, PairToken } from './pair-tokens.js';
import { UnreadablePairs } from './unreadable-pairs.js';

/** What a body holds: the members of an object, or the elements of a list. */
export type BodyContext = 'list' | 'object';

/** What a place of the text holds: a body, or the document around the first one. */
export type PairContext = BodyContext | 'document';

/** Where the reading stands inside the text: what it is in, the names on the way, the next position. */
export type PairFrame<Context extends PairContext = PairContext> = {
    context: Context;
    index: number;
    path: readonly string[];
};

/** What the reading keeps while it walks the tokens of a text. */
export type PairReading = {
    cursor: number;
    disabled: boolean;
    end: PairToken;
    nested: boolean;
    nesting: PairNesting;
    pending: string[];
    rows: JsonPair[];
    /** The line of the last token that ended a value, so a comment on that line belongs to its row. */
    tail: number;
    tokens: readonly PairToken[];
};

/** The tokens that leave a value behind them: a comment after one, on its line, speaks of that value. */
const ENDS_VALUE: ReadonlySet<number> = new Set([
    PAIR_KIND.number,
    PAIR_KIND.trueValue,
    PAIR_KIND.falseValue,
    PAIR_KIND.nullValue,
    PAIR_KIND.closeBrace,
    PAIR_KIND.closeBracket,
    PAIR_KIND.comma,
]);

/** How deep an object or a list may nest before the text is refused. */
export const MAX_DEPTH = 256;

/** A reading at the start of a scanned text; its rows are `disabled` when the text is a commented one. */
export function readingOf(scan: PairScan, nesting: PairNesting, disabled: boolean): PairReading {
    return {
        cursor: 0,
        disabled,
        end: scan.end,
        nested: false,
        nesting,
        pending: [],
        rows: [],
        tail: -1,
        tokens: scan.tokens,
    };
}

/** The token the reading stands at; past the last one, the end of the text. */
export function currentToken(reading: PairReading): PairToken {
    return reading.tokens[reading.cursor] ?? reading.end;
}

/** The token after `ahead` more, or the end of the text. */
export function tokenAfter(reading: PairReading, ahead: number): PairToken {
    return reading.tokens[reading.cursor + ahead] ?? reading.end;
}

/** Moves on past the token the reading stands at. */
export function consumeToken(reading: PairReading): void {
    const token = currentToken(reading);

    reading.cursor += 1;
    reading.tail = ENDS_VALUE.has(token.kind) ? token.line : -1;
}

/** Stops the reading at a token it cannot take: unfinished when that token is the end of the text. */
export function failAt(token: PairToken, offRow = false): never {
    throw new UnreadablePairs(token.kind === PAIR_KIND.eof, {
        from: token.offset,
        offRow,
        to: token.end,
    });
}

/**
 * A row of the text: the descriptions that wait go to it, and it is off when the reading is of a
 * commented text. `listed` says its value is an element of a list.
 */
export function emitRow(
    reading: PairReading,
    path: readonly string[],
    value: string,
    listed: boolean,
): void {
    reading.rows.push({
        description: reading.pending.splice(0).join('\n'),
        enabled: !reading.disabled,
        key: joinPath(path, reading.nesting, listed),
        value,
    });
    reading.nested ||= path.length > 1;
}

/** Adds a piece of description to what a row already says. */
export function joinedDescription(description: string, piece: string): string {
    return description === '' ? piece : `${description}\n${piece}`;
}

/** What waits when no row comes after it goes to the last row there is, or is lost with the text that holds no row. */
export function settledPending(reading: PairReading): void {
    const last = reading.rows.at(-1);

    if (last !== undefined && reading.pending.length > 0) {
        last.description = joinedDescription(
            last.description,
            reading.pending.splice(0).join('\n'),
        );
    }
}
