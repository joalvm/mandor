import type { RequestLine } from './request-line.js';

/** One row of a `form` body: the usual line, plus whether the value is text or a file of the repo. */
export type RequestFormField = RequestLine & { kind: 'text' | 'file' };

/**
 * What gets sent, one shape per type. A `json`, `text` or `xml` body keeps its content as
 * written, `{{var}}` included; a `urlencoded` or `form` body is lines; a `binary` body names one
 * file of the repo, relative to its root. A GraphQL operation is no body of a request of HTTP: it
 * is a kind of request of its own, and only leaves as a body (`SendableBody`).
 */
export type RequestBody =
    | { type: 'none' }
    | { type: 'json' | 'text' | 'xml'; content: string }
    | { type: 'urlencoded'; fields: RequestLine[] }
    | { type: 'form'; fields: RequestFormField[] }
    | { type: 'binary'; file: string };

/**
 * The body of one type. An intersection, not an `Extract`: `json`, `text` and `xml` share one
 * shape, and extracting one of the three from it would find nothing.
 */
export type RequestBodyOf<T extends RequestBody['type']> = RequestBody & { type: T };
