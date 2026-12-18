import { SCALAR_KINDS, OPEN_KINDS, PAIR_KIND } from './pair-kinds.js';
import { plainToken } from './pair-comment-block.js';
import {
    MAX_DEPTH,
    consumeToken,
    failAt,
    type BodyContext,
    type PairReading,
} from './pair-reading.js';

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
 * wire would carry it. Its comments wait as pieces of description for the row it ends up in. With
 * `rows`, the value is the one of a row, which keeps no row inside: a line that turns one off is refused.
 */
export function compactValue(reading: PairReading, rows = false, depth = 0): CompactValue {
    const token = plainToken(reading);
    const shape = SHAPES.get(token.kind);

    if (depth > MAX_DEPTH || (shape === undefined && !SCALAR_KINDS.has(token.kind))) {
        failAt(token);
    }

    consumeToken(reading);

    if (shape === undefined) {
        return { nested: false, text: token.text };
    }

    const { items, nested } = compactItems(reading, shape, rows, depth);

    return { nested, text: `${shape.open}${items.join(',')}${shape.close}` };
}

/** The items of an object or a list up to its closer, which is taken; `nested` says one of them opens another. */
function compactItems(
    reading: PairReading,
    shape: Shape,
    rows: boolean,
    depth: number,
): { items: string[]; nested: boolean } {
    const items: string[] = [];
    const body = rows ? bodyOf(shape) : undefined;
    let nested = false;

    for (
        let next = plainToken(reading, body);
        next.kind !== shape.closer;
        next = plainToken(reading, body)
    ) {
        nested ||= OPEN_KINDS.has(next.kind);
        items.push(
            shape.member
                ? compactMember(reading, rows, depth)
                : compactValue(reading, rows, depth + 1).text,
        );
        closeItem(reading, shape, body);
    }

    consumeToken(reading);

    return { items, nested };
}

/** The body a shape holds: the members of an object, or the elements of a list. */
function bodyOf(shape: Shape): BodyContext {
    return shape.member ? 'object' : 'list';
}

/** The `"key":value` of a member of an object, the key as it was written. */
function compactMember(reading: PairReading, rows: boolean, depth: number): string {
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

    return `${key.text}:${compactValue(reading, rows, depth + 1).text}`;
}

/** After an item, a comma goes on to the next one, and the closer ends the list; nothing else reads. */
function closeItem(reading: PairReading, shape: Shape, rows: BodyContext | undefined): void {
    const next = plainToken(reading, rows);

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
