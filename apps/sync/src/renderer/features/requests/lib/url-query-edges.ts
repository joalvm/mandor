/** What a query keeps of the pairs it had at both ends, and what lies between. */
type QueryEdges = {
    /** How many pairs, counted from the start, the query still spells as it did. */
    head: number;
    /** The text between them, which is what was edited. */
    middle: string;
    /** How many pairs, counted from the end, the query still spells as it did. */
    tail: number;
};

/** How many pairs an end took, and where the text left over begins or ends. */
type Taken = { count: number; edge: number };

/** Where the text after the pair and its `&` begins, when the query spells the pair at `from`. */
function afterPair(
    query: string,
    from: number,
    to: number,
    spelling: string | undefined,
): number | undefined {
    if (spelling === undefined || !query.startsWith(spelling, from)) {
        return undefined;
    }

    const end = from + spelling.length;

    if (end > to) {
        return undefined;
    }

    if (end === to) {
        return to;
    }

    return query.startsWith('&', end) ? end + 1 : undefined;
}

/** Where the text before the pair and its `&` ends, when the query spells the pair up to `to`. */
function beforePair(
    query: string,
    from: number,
    to: number,
    spelling: string | undefined,
): number | undefined {
    if (spelling === undefined) {
        return undefined;
    }

    const start = to - spelling.length;

    if (start < from || !query.startsWith(spelling, start)) {
        return undefined;
    }

    if (start === from) {
        return from;
    }

    return query.startsWith('&', start - 1) ? start - 1 : undefined;
}

function takenFromStart(query: string, spellings: readonly string[]): Taken {
    let edge = 0;
    let count = 0;
    let next = afterPair(query, edge, query.length, spellings[count]);

    while (next !== undefined) {
        edge = next;
        count += 1;
        next = afterPair(query, edge, query.length, spellings[count]);
    }

    return { count, edge };
}

function takenFromEnd(query: string, from: number, spellings: readonly string[]): Taken {
    let edge = query.length;
    let count = 0;
    let next = beforePair(query, from, edge, spellings[spellings.length - 1 - count]);

    while (next !== undefined) {
        edge = next;
        count += 1;
        next = beforePair(query, from, edge, spellings[spellings.length - 1 - count]);
    }

    return { count, edge };
}

/**
 * Which pairs of a query are the ones it spelled before, counting from both ends. A pair is
 * whole where it stands between `&`, however many `&` its own value carries, so a value like
 * `x&y` stays one pair while the text around it changes.
 */
export function unchangedEdges(query: string, spellings: readonly string[]): QueryEdges {
    const head = takenFromStart(query, spellings);
    const tail = takenFromEnd(query, head.edge, spellings.slice(head.count));

    return { head: head.count, middle: query.slice(head.edge, tail.edge), tail: tail.count };
}
