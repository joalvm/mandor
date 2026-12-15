import type { SnippetHeader } from './snippet-request.js';

/** Whether a header names the type of the body, whatever the case of its name. */
export function isContentType([name]: SnippetHeader): boolean {
    return name.toLowerCase() === 'content-type';
}

/** A body says what it is unless the request already did. */
export function withContentType(headers: SnippetHeader[], contentType: string): SnippetHeader[] {
    return headers.some(isContentType) ? headers : [...headers, ['Content-Type', contentType]];
}
