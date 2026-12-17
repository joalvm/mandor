/** An escape of a byte: what a path value already says in the spelling of a url. */
const ESCAPE = /(%[\da-f]{2})/iu;

/**
 * The value of a path parameter as it goes on the wire, inside one segment: an escape written in
 * it leaves as it is, as in a row of the query, and the rest is encoded, a `%` that starts no
 * escape with it. A `+` is a plus in a path, so it is encoded as well.
 */
export function encodePathValue(text: string): string {
    return (
        text
            // The capture keeps what was split by: every odd part leaves as it is.
            .split(ESCAPE)
            .map((part, index) => (index % 2 === 1 ? part : encodeURIComponent(part)))
            .join('')
    );
}
