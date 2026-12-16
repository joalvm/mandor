import type { RequestLine } from '@mandor/schema';
import { encodeQueryPairTemplate } from '@mandor/vars';

/**
 * Bruno keeps the query inside the url and lists it again as parameters: the url carries the
 * enabled rows as they are sent, since Bruno sends the url as it is.
 */
export function urlWithQuery(url: string, query: readonly RequestLine[]): string {
    const sent = query
        .filter((line) => line.key !== '' && line.enabled)
        .map((line) => encodeQueryPairTemplate(line.key, line.value));

    if (sent.length === 0) {
        return url;
    }

    return `${url}${url.includes('?') ? '&' : '?'}${sent.join('&')}`;
}
