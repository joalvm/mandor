import type { SnippetBody, SnippetRequest } from '@mandor/codegen';
import { compactQuery, graphqlPayload } from '@mandor/graphql';
import { bodyAccept, bodyContentType } from '@mandor/schema';
import { compactJson } from '@mandor/validate';
import type { ResolvedBody, ResolvedBodyOf, ResolvedRequest } from '@mandor/runner';

/** The content type a snippet declares: the one the user wrote, or the one the body implies. */
function contentTypeOf(resolved: ResolvedRequest): string {
    const written = resolved.headers.find(([name]) => name.toLowerCase() === 'content-type');

    return written?.[1] ?? bodyContentType(resolved.body) ?? 'text/plain';
}

function noSnippetBody(): SnippetBody {
    return { type: 'none' };
}

function contentSnippet(
    body: ResolvedBodyOf<'text' | 'xml'>,
    resolved: ResolvedRequest,
): SnippetBody {
    return { type: 'text', contentType: contentTypeOf(resolved), text: body.content };
}

/**
 * A JSON body as a send puts it on the wire — the comments and the trailing commas of the editor
 * left behind — and on one line, so the code carries no break nor indent the server never reads.
 */
function jsonSnippet(body: ResolvedBodyOf<'json'>, resolved: ResolvedRequest): SnippetBody {
    return { type: 'text', contentType: contentTypeOf(resolved), text: compactJson(body.content) };
}

/**
 * A GraphQL body as a send puts it on the wire, its query on one line the way a JSON body is: the
 * breaks and indents of the editor are nothing the server reads.
 */
function graphqlSnippet(body: ResolvedBodyOf<'graphql'>, resolved: ResolvedRequest): SnippetBody {
    return {
        type: 'text',
        contentType: contentTypeOf(resolved),
        text: graphqlPayload({ ...body, query: compactQuery(body.query) }),
    };
}

/** Each type of body as the library writes it. A file sent whole does not travel in a snippet. */
const SNIPPET_BODY_OF_TYPE: {
    [T in ResolvedBody['type']]: (
        body: ResolvedBodyOf<T>,
        resolved: ResolvedRequest,
    ) => SnippetBody;
} = {
    binary: noSnippetBody,
    form: (body) => ({
        type: 'form',
        fields: body.fields.map(({ key, value, kind }) => ({ name: key, value, kind })),
    }),
    graphql: graphqlSnippet,
    json: jsonSnippet,
    none: noSnippetBody,
    text: contentSnippet,
    urlencoded: (body) => ({ type: 'urlencoded', fields: body.fields }),
    xml: contentSnippet,
};

function snippetBodyIn<T extends ResolvedBody['type']>(
    type: T,
    body: ResolvedBodyOf<T>,
    resolved: ResolvedRequest,
): SnippetBody {
    return SNIPPET_BODY_OF_TYPE[type](body, resolved);
}

function bodyOf(resolved: ResolvedRequest): SnippetBody {
    return snippetBodyIn(resolved.body.type, resolved.body, resolved);
}

/**
 * The headers of the request and the answer type its body implies when the user wrote none, as a
 * send adds it: a GraphQL snippet asks the server for the same answer the send does.
 */
function headersOf(resolved: ResolvedRequest): [string, string][] {
    const accept = bodyAccept(resolved.body);
    const written = resolved.headers.some(([name]) => name.toLowerCase() === 'accept');

    if (accept === null || written) {
        return [...resolved.headers];
    }

    return [...resolved.headers, ['Accept', accept]];
}

function leftOutFileOf(body: ResolvedBody): string | null {
    if (body.type !== 'binary') {
        return null;
    }

    return body.file;
}

/**
 * The request of the window as a snippet is written: its body as the library knows it. A file
 * sent as the whole body does not travel in a snippet, so it is named apart for the window to say
 * so. A GraphQL body the send would refuse throws the same error the send throws.
 */
export function snippetRequestOf(resolved: ResolvedRequest): {
    request: SnippetRequest;
    leftOutFile: string | null;
} {
    const { method, url, body } = resolved;

    return {
        request: { method, url, headers: headersOf(resolved), body: bodyOf(resolved) },
        leftOutFile: leftOutFileOf(body),
    };
}
