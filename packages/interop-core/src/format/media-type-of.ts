/** The media type a `Content-Type` value names, without its parameters, in lower case. */
export function mediaTypeOf(contentType: string): string {
    return (contentType.split(';')[0] ?? '').trim().toLowerCase();
}

/** The word some documents give the body of a saved answer, which says its type with no header. */
type PlainBodyWord = 'json' | 'xml' | 'html' | 'text';

/**
 * The types the kind of a body says alone: Bruno names a body by such a word and Postman a
 * preview, and reads the type back from it. Any other type travels as a header of the answer.
 */
export const PLAIN_BODY_TYPES: Readonly<Record<PlainBodyWord, string>> = {
    json: 'application/json',
    xml: 'application/xml',
    html: 'text/html',
    text: 'text/plain',
};

const WORD_OF_TYPE = new Map(
    Object.entries(PLAIN_BODY_TYPES).map(([word, type]) => [type, word as PlainBodyWord]),
);

/** The word that says `contentType` alone, when there is one; it has to be the type exactly. */
export function plainWordOf(contentType: string): PlainBodyWord | undefined {
    return WORD_OF_TYPE.get(contentType);
}
