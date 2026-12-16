import { encodeQueryName, encodeQueryValue } from './query-text.js';

type Pairs = readonly (readonly [string, string])[];

/** The pairs to append: `written` are query rows, `literal` are values such as a credential. */
export type QueryPairs = { written: Pairs; literal?: Pairs | undefined };

/**
 * `url` with the pairs after whatever query it already has, which is left as it was:
 * `searchParams` would write all of it again in its own spelling. Throws a `TypeError` on a
 * url that is not absolute.
 */
export function urlWithQuery(url: string, { written, literal = [] }: QueryPairs): string {
    const parsed = new URL(url);
    const appended = [
        ...written.map(([name, value]) => `${encodeQueryName(name)}=${encodeQueryValue(value)}`),
        ...literal.map(([name, value]) => new URLSearchParams([[name, value]]).toString()),
    ];
    const query = [parsed.search.slice(1), ...appended].filter((part) => part !== '');

    if (appended.length > 0) {
        // The setter takes one leading `?` for its own: a row that starts with one keeps it.
        parsed.search = `?${query.join('&')}`;
    }

    return parsed.toString();
}
