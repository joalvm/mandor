import type { HttpResponse } from '@mandor/schema';

/**
 * How much of a body an agent is handed: enough to judge an answer by, while a page of HTML or
 * a dump of records would cost it more than it tells. Characters, not bytes: the cut is of text.
 */
export const SHOWN_CHARACTERS = 32 * 1024;

/** A body as the agent reads it: its text, cut, or why it has none and how big it was. */
type BodyView =
    | { text: string; bytes: number; truncated: boolean }
    | { omitted: 'binary' | 'large'; bytes: number; contentType: string | null };

/** What an agent reads of an answer: status, headers and body. */
export type AnswerView = {
    status: number;
    statusText: string;
    headers: [string, string][];
    body: BodyView | null;
};

function contentTypeOf(headers: readonly [string, string][]): string | null {
    return headers.find(([name]) => name.toLowerCase() === 'content-type')?.[1] ?? null;
}

function bodyView({ body, headers, sizes }: HttpResponse): BodyView | null {
    const bytes = sizes.bodyBytes;

    if (body === null) {
        return null;
    }

    if (body.kind === 'stored') {
        return { omitted: 'large', bytes, contentType: body.contentType };
    }

    if (body.encoding === 'base64') {
        return { omitted: 'binary', bytes, contentType: contentTypeOf(headers) };
    }

    return {
        text: body.text.slice(0, SHOWN_CHARACTERS),
        bytes,
        truncated: body.text.length > SHOWN_CHARACTERS,
    };
}

/**
 * An answer as the agent reads it. The run hid every secret in it before handing it here, so
 * the cut never leaves the first characters of one behind.
 */
export function answerView(response: HttpResponse): AnswerView {
    return {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
        body: bodyView(response),
    };
}
