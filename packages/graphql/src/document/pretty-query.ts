import { parse, print } from 'graphql';

/**
 * The query laid out the way GraphiQL's prettify lays it out: printed anew from what it parses
 * to. Comments are not part of what a query parses to, so they go, as they go in GraphiQL. A
 * query that does not parse is left as its author wrote it: `null`.
 */
export function prettyQuery(query: string): string | null {
    try {
        return print(parse(query));
    } catch {
        return null;
    }
}
