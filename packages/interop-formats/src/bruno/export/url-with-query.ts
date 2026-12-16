import type { RequestLine } from '@mandor/schema';
import { sentPairTemplateOf } from '@mandor/vars';

type Address = {
    url: string;
    query: readonly RequestLine[];
    /** False writes the rows as typed, as they are sent with encoding off. */
    encodeUrl: boolean | undefined;
};

/**
 * Bruno keeps the query inside the url and lists it again as parameters: the url carries the
 * enabled rows as they are sent, since Bruno sends the url as it is.
 */
export function urlWithQuery({ url, query, encodeUrl }: Address): string {
    const pair = sentPairTemplateOf(encodeUrl);
    const sent = query
        .filter((line) => line.key !== '' && line.enabled)
        .map((line) => pair(line.key, line.value));

    if (sent.length === 0) {
        return url;
    }

    return `${url}${url.includes('?') ? '&' : '?'}${sent.join('&')}`;
}
