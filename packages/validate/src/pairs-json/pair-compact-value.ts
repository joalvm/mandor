import { SCALAR_KINDS, OPEN_KINDS, PAIR_KIND } from './pair-kinds.js';
import { plainToken } from './pair-comment-block.js';
import { MAX_DEPTH, consumeToken, failAt, type PairReading } from './pair-reading.js';

/** A value written on one line, with no comment and no comma left over; `nested` says a list holds an object or a list. */
export type CompactValue = { nested: boolean; text: string };

type Shape = { close: string; closer: number; member: boolean; open: string };

const SHAPES: ReadonlyMap<number, Shape> = new Map([
    [PAIR_KIND.openBrace, { close: '}', closer: PAIR_KIND.closeBrace, member: true, open: '{' }],
    [
        PAIR_KIND.openBracket,
        { close: ']', closer: PAIR_KIND.closeBracket, member: false, open: '[' },
    ],
]);

/**
 * The next value, whole and compact: the text of its tokens with no spacing between them, as the
 * wire would carry it. Its comments wait as pieces of description for the row it ends up in.
 */
export function compactValue(reading: PairReading, depth = 0): CompactValue {
    const token = plainToken(reading);
    const shape = SHAPES.get(token.kind);

    if (depth > MAX_DEPTH || (shape === undefined && !SCALAR_KINDS.has(token.kind))) {
        failAt(token);
    }

    consumeToken(reading);

    if (shape === undefined) {
        return { nested: false, text: token.text };
    }

    const items: string[] = [];
    let nested = false;

    for (let next = plainToken(reading); next.kind !== shape.closer; next = plainToken(reading)) {
        nested ||= OPEN_KINDS.has(next.kind);
        items.push(
            shape.member ? compactMember(reading, depth) : compactValue(reading, depth + 1).text,
        );
        closeItem(reading, shape);
    }

    consumeToken(reading);

    return { nested, text: `${shape.open}${items.join(',')}${shape.close}` };
}

/** The `"key":value` of a member of an object, the key as it was written. */
function compactMember(reading: PairReading, depth: number): string {
    const key = plainToken(reading);

    if (key.kind !== PAIR_KIND.string) {
        failAt(key);
    }

    consumeToken(reading);

    const colon = plainToken(reading);

    if (colon.kind !== PAIR_KIND.colon) {
        failAt(colon);
    }

    consumeToken(reading);

    return `${key.text}:${compactValue(reading, depth + 1).text}`;
}

/** After an item, a comma goes on to the next one, and the closer ends the list; nothing else reads. */
function closeItem(reading: PairReading, shape: Shape): void {
    const next = plainToken(reading);

    if (next.kind === PAIR_KIND.comma) {
        consumeToken(reading);

        return;
    }

    if (next.kind !== shape.closer) {
        failAt(next);
    }
}

/**
 * Whether the list the reading stands at holds only simple values: read ahead and come back, so
 * nothing the look finds is kept. A list that holds an object or a list is one value, in a style that shows it so.
 */
export function isSimpleList(reading: PairReading): boolean {
    const { cursor, tail } = reading;
    const waiting = reading.pending.length;
    const { nested } = compactValue(reading);

    reading.cursor = cursor;
    reading.tail = tail;
    reading.pending.length = waiting;

    return !nested;
}
