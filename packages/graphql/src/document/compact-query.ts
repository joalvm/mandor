import { stripIgnoredCharacters } from 'graphql';

/**
 * The query on one line, without what a server ignores of it — breaks, indents, commas and
 * comments — the way graphql-js minifies a document: what a snippet carries, since the send would
 * reach the same server with the same meaning. A query that does not even split into tokens is
 * left as its author wrote it, for the payload to refuse it the way a send does.
 */
export function compactQuery(query: string): string {
    try {
        return stripIgnoredCharacters(query);
    } catch {
        return query;
    }
}
