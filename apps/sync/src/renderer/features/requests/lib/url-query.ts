import { matchedRequestLines, type RequestLine } from '@mandor/schema';

import { unchangedEdges } from './url-query-edges.js';
import { withHiddenLines, type ShownLine } from './url-query-hidden.js';

/** How the bar spells a row: `key=value`, or the key alone when the value is empty. */
function spellingOf(line: RequestLine): string {
    return line.value === '' ? line.key : `${line.key}=${line.value}`;
}

/**
 * The url a person reads and the query the request carries are one line, not two fields: the
 * pairs that go out hang from the url after its `?`, spelled as they travel. What the window
 * shows is literal — the variables stand as written — because encoding is the sender's to do
 * on its way out, not the reader's.
 *
 * Editing the line from the bar says the pairs that go out and nothing else: a row switched
 * off never reaches the line, so it stays in the query where it was, and a row the line still
 * spells keeps what it carries. A pair with no `=` keeps its value empty; one with nothing
 * after the `?` is a pair of a name and no value.
 */
export function composeUrlOf(url: string, query: readonly RequestLine[]): string {
    const sending = query.filter((line) => line.enabled);

    if (sending.length === 0) {
        return url;
    }

    return `${url}?${sending.map(spellingOf).join('&')}`;
}

/** The pair a bar segment spells: no `=` keeps the value empty. */
function pairOf(segment: string): { key: string; value: string } {
    const equals = segment.indexOf('=');

    return equals === -1
        ? { key: segment, value: '' }
        : { key: segment.slice(0, equals), value: segment.slice(equals + 1) };
}

type Shown = { at: number; line: RequestLine; spelling: string };

type Tagged = RequestLine & { at: number; was: RequestLine };

function isTagged(row: RequestLine): row is Tagged {
    return 'at' in row && 'was' in row;
}

/** The row a pair of the edited middle ended up as, with the place the row had before, if it had one. */
function shownOf(row: RequestLine): ShownLine {
    if (!isTagged(row)) {
        return { at: undefined, line: row };
    }

    const { at, was, ...rest } = row;

    return { at, line: rest.key === was.key && rest.value === was.value ? was : rest };
}

/** What the bar spells of a row: the rows it spells nothing of are half typed, and drop out. */
function shownLines(previous: readonly RequestLine[]): Shown[] {
    return previous.flatMap((line, at) => {
        const spelling = spellingOf(line);

        return line.enabled && spelling !== '' ? [{ at, line, spelling }] : [];
    });
}

/**
 * The url and its pairs, split apart from the line the bar holds. The pairs that still say what
 * they said at the start and the end of the query are the rows they were; only what lies
 * between is read again, and takes the row it was where it can. What the bar never shows —
 * the rows switched off — comes back where it was.
 */
export function splitUrlOf(
    text: string,
    previous: readonly RequestLine[],
): { query: RequestLine[]; url: string } {
    const at = text.indexOf('?');
    const typed = at === -1 ? '' : text.slice(at + 1);
    const shown = shownLines(previous);
    const spellings = shown.map(({ spelling }) => spelling);
    const { head, middle, tail } = unchangedEdges(typed, spellings);
    const tailFrom = shown.length - tail;
    const edited = shown
        .slice(head, tailFrom)
        .map(({ at: place, line }) => ({ ...line, at: place, was: line }));
    const read = middle
        .split('&')
        .filter((segment) => segment !== '')
        .map(pairOf);
    const kept: ShownLine[] = [
        ...shown.slice(0, head),
        ...matchedRequestLines(read, edited).lines.map(shownOf),
        ...shown.slice(tailFrom),
    ];

    return {
        query: withHiddenLines(previous, kept),
        url: at === -1 ? text : text.slice(0, at),
    };
}
