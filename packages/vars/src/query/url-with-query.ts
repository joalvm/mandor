import { encodeQueryName, encodeQueryValue, typedUrlText } from './query-text.js';

type Pair = readonly [string, string];

type Pairs = readonly Pair[];

/** The pairs to append: `written` are query rows, `literal` are values such as a credential. */
export type QueryPairs = {
    written: Pairs;
    literal?: Pairs | undefined;
    /** False sends the rows as typed: only what a request cannot hold is encoded. */
    encode?: boolean | undefined;
};

function encodedPair([name, value]: Pair): string {
    return `${encodeQueryName(name)}=${encodeQueryValue(value)}`;
}

function typedPair([name, value]: Pair): string {
    return `${typedUrlText(name)}=${typedUrlText(value)}`;
}

/**
 * `url` with the pairs after whatever query it already has, which is left as it was:
 * `searchParams` would write all of it again in its own spelling. Throws a `TypeError` on a
 * url that is not absolute.
 */
export function urlWithQuery(
    url: string,
    { written, literal = [], encode = true }: QueryPairs,
): string {
    const parsed = new URL(url);
    const appended = [
        ...written.map(encode ? encodedPair : typedPair),
        ...literal.map(([name, value]) => new URLSearchParams([[name, value]]).toString()),
    ];
    const query = [parsed.search.slice(1), ...appended].filter((part) => part !== '');

    if (appended.length > 0) {
        // The setter takes one leading `?` for its own: a row that starts with one keeps it.
        parsed.search = `?${query.join('&')}`;
    }

    return parsed.toString();
}
