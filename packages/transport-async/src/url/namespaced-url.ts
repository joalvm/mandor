/** The scheme and the authority an address begins with: a host may be named like a namespace. */
const ORIGIN = /^[^:/?#]+:\/\/[^/?#]*/u;

/**
 * The address that joins a namespace: it rides the path, ahead of the query, which stays as it
 * was written. A path that already ends in it keeps it once; none, or `/`, is the root one.
 */
export function namespacedUrl(url: string, namespace: string | undefined): string {
    if (namespace === undefined || namespace === '/') {
        return url;
    }

    const end = url.search(/[?#]|$/u);
    const address = url.slice(0, end).replace(/\/+$/u, '');
    const named = address.replace(ORIGIN, '').endsWith(namespace);

    return `${address}${named ? '' : namespace}${url.slice(end)}`;
}
