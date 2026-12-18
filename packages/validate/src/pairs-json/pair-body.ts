import { significantToken } from './pair-comment-block.js';
import { compactValue, isSimpleList } from './pair-compact-value.js';
import { OPEN_KINDS, PAIR_KIND } from './pair-kinds.js';
import {
    MAX_DEPTH,
    consumeToken,
    emitRow,
    failAt,
    type BodyContext,
    type PairFrame,
    type PairReading,
} from './pair-reading.js';
import type { PairNesting } from './json-pair.js';
import { decodedString } from './pair-text.js';
import type { PairToken } from './pair-tokens.js';

type Body = PairFrame<BodyContext>;

type ValueReader = (
    reading: PairReading,
    frame: Body,
    path: readonly string[],
    token: PairToken,
) => void;

/** Whether the object of a list is numbered in the key: a style that shows an object as a key does. */
const POSITIONAL: Readonly<Record<PairNesting, boolean>> = {
    brackets: true,
    dots: true,
    json: false,
};

/** A value that is a text, a number, a boolean or nothing: one row, with the text it says. */
function scalar(textOf: (text: string) => string): ValueReader {
    return (reading, frame, path, token) => {
        consumeToken(reading);
        reading.tail = token.line;
        emitRow(reading, path, textOf(token.text), frame.context === 'list');
    };
}

/** An object or a list whose members are rows of their own, one name deeper. */
function descend(context: BodyContext, closer: number): ValueReader {
    return (reading, _frame, path, token) => {
        if (path.length > MAX_DEPTH) {
            failAt(token);
        }

        consumeToken(reading);
        readBody(reading, { context, index: 0, path }, closer);
    };
}

/** An object or a list that is one row: its value is the text of it, whole and compact. */
const keepWhole: ValueReader = (reading, _frame, path) => {
    const value = compactValue(reading, true);

    if (value.text !== '{}' && value.text !== '[]') {
        emitRow(reading, path, value.text, false);
        reading.nested = true;
    }
};

const descendList = descend('list', PAIR_KIND.closeBracket);

/** A list of simple values under a key is rows of its own, and anything else is the value of one. */
const keepList: ValueReader = (reading, frame, path, token) => {
    const read = isSimpleList(reading) ? descendList : keepWhole;

    read(reading, frame, path, token);
};

const SCALARS: readonly [number, ValueReader][] = [
    [PAIR_KIND.string, scalar(decodedString)],
    [PAIR_KIND.number, scalar((text) => text)],
    [PAIR_KIND.trueValue, scalar((text) => text)],
    [PAIR_KIND.falseValue, scalar((text) => text)],
    [PAIR_KIND.nullValue, scalar(() => '')],
];

const DESCENDING: ReadonlyMap<number, ValueReader> = new Map([
    ...SCALARS,
    [PAIR_KIND.openBrace, descend('object', PAIR_KIND.closeBrace)],
    [PAIR_KIND.openBracket, descendList],
]);

const KEEPING: ReadonlyMap<number, ValueReader> = new Map([
    ...SCALARS,
    [PAIR_KIND.openBrace, keepWhole],
    [PAIR_KIND.openBracket, keepList],
]);

/** What each style does with a value: brackets and dots walk into it, json keeps what is not a simple list. */
const VALUES: Readonly<Record<PairNesting, ReadonlyMap<number, ValueReader>>> = {
    brackets: DESCENDING,
    dots: DESCENDING,
    json: KEEPING,
};

const ENTRIES: Readonly<Record<BodyContext, (reading: PairReading, frame: Body) => void>> = {
    list: readElement,
    object: readMember,
};

/**
 * Reads the members of an object or the elements of a list up to its closer, and takes the closer.
 * A comma goes between the entries, and one after the last is free: the editor takes it too.
 */
export function readBody(reading: PairReading, frame: Body, closer: number): void {
    let token = significantToken(reading, frame, readBody);

    while (token.kind !== closer) {
        ENTRIES[frame.context](reading, frame);
        token = afterEntry(reading, frame, closer);
    }

    consumeToken(reading);
}

function afterEntry(reading: PairReading, frame: Body, closer: number): PairToken {
    const token = significantToken(reading, frame, readBody);

    if (token.kind === PAIR_KIND.comma) {
        consumeToken(reading);

        return significantToken(reading, frame, readBody);
    }

    if (token.kind !== closer) {
        failAt(token);
    }

    return token;
}

function takeKind(reading: PairReading, frame: Body, kind: number): PairToken {
    const token = significantToken(reading, frame, readBody);

    if (token.kind !== kind) {
        failAt(token);
    }

    consumeToken(reading);

    return token;
}

function readMember(reading: PairReading, frame: Body): void {
    const key = takeKind(reading, frame, PAIR_KIND.string);

    takeKind(reading, frame, PAIR_KIND.colon);
    readValue(reading, frame, [...frame.path, decodedString(key.text)]);
}

function readElement(reading: PairReading, frame: Body): void {
    const token = significantToken(reading, frame, readBody);
    const numbered = POSITIONAL[reading.nesting] && OPEN_KINDS.has(token.kind);

    readValue(reading, frame, numbered ? [...frame.path, String(frame.index)] : frame.path);
    frame.index += 1;
}

function readValue(reading: PairReading, frame: Body, path: readonly string[]): void {
    const token = significantToken(reading, frame, readBody);
    const read = VALUES[reading.nesting].get(token.kind);

    if (read === undefined) {
        failAt(token);
    }

    read(reading, frame, path, token);
}
