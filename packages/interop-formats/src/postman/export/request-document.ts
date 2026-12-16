import {
    colonPathOf,
    concreteAuthOf,
    plainWordOf,
    type FormatDocument,
    type WorkspaceFolderNode,
} from '@mandor/interop-core';
import {
    exampleRequest,
    inheritedHeaders,
    parseHttpSend,
    type CollectionItem,
    type RequestExample,
    type SendableBody,
    type HttpSend,
    type ResponseCookie,
} from '@mandor/schema';
import { sentPairTemplateOf } from '@mandor/vars';

import { authDocumentOf } from './auth-document.js';
import { bodyDocumentOf, rowMarksOf, rowsOf } from './body-document.js';
import { profileDocumentOf } from './profile-document.js';
import { scriptEventsOf } from './script-events.js';

function urlDocumentOf(request: HttpSend): FormatDocument {
    const path = colonPathOf(request.url);
    const query = rowsOf(request.query);
    const pair = sentPairTemplateOf(request.settings.encodeUrl);
    const sent = request.query
        .filter((line) => line.key !== '' && line.enabled)
        .map((line) => pair(line.key, line.value));
    const variable = request.pathParams
        .filter((line) => line.key !== '')
        .map((line) => ({ key: line.key, value: line.value, ...rowMarksOf(line) }));

    return {
        raw: sent.length === 0 ? path : `${path}?${sent.join('&')}`,
        ...(query.length === 0 ? {} : { query }),
        ...(variable.length === 0 ? {} : { variable }),
    };
}

/** What goes out of a request: the same whether it is the request or the one of an example. */
function requestPartOf(request: HttpSend, chain: readonly WorkspaceFolderNode[]): FormatDocument {
    const auth = concreteAuthOf(request.auth);
    const body = bodyDocumentOf(request.body);

    return {
        method: request.method,
        header: rowsOf(inheritedHeaders(chain, request.headers).sent),
        ...(body === undefined ? {} : { body }),
        url: urlDocumentOf(request),
        ...(auth === undefined ? {} : { auth: authDocumentOf(auth) }),
        ...(request.description === undefined ? {} : { description: request.description }),
    };
}

/**
 * The headers it answers with, and a type they do not say: a plain one as the language of the
 * preview, which Postman reads it back from, and any other first among the headers.
 */
function answerOf({ contentType, headers = [] }: RequestExample<SendableBody>): FormatDocument {
    const says = headers.some(([key]) => key.toLowerCase() === 'content-type');
    const preview = plainWordOf(contentType);
    const unsaid = contentType !== '' && !says && preview === undefined;

    return {
        header: [
            ...(unsaid ? [{ key: 'Content-Type', value: contentType }] : []),
            ...headers.map(([key, value]) => ({ key, value })),
        ],
        ...(preview === undefined ? {} : { _postman_previewlanguage: preview }),
    };
}

/** A cookie as Postman writes it, which asks for a domain and a path even when none is known. */
function cookieDocumentOf({
    name,
    value,
    domain = '',
    path = '',
    expires,
    httpOnly,
    secure,
}: ResponseCookie): FormatDocument {
    return {
        name,
        value,
        domain,
        path,
        ...(expires === undefined ? {} : { expires }),
        httpOnly,
        secure,
    };
}

function examplesOf(request: HttpSend, chain: readonly WorkspaceFolderNode[]): FormatDocument[] {
    return request.examples.map((example) => {
        const code = Number.parseInt(example.status, 10);
        const cookies = example.cookies ?? [];

        return {
            name: example.name,
            originalRequest: requestPartOf(exampleRequest(request, example), chain),
            ...(Number.isNaN(code) ? {} : { code }),
            ...answerOf(example),
            ...(cookies.length === 0 ? {} : { cookie: cookies.map(cookieDocumentOf) }),
            body: example.body,
        };
    });
}

/**
 * One request of the collection as the item Postman lists it. Postman has no headers at a level,
 * so the request carries those of `chain`, the levels over it with the closest first: what goes
 * out is what Mandor sends.
 */
export function requestDocumentOf(
    item: CollectionItem,
    chain: readonly WorkspaceFolderNode[] = [],
): FormatDocument {
    const request = parseHttpSend(item);
    const events = scriptEventsOf(request.scripts);

    return {
        name: item.name,
        request: requestPartOf(request, chain),
        response: examplesOf(request, chain),
        ...(events.length === 0 ? {} : { event: events }),
        ...profileDocumentOf(request.settings),
    };
}
