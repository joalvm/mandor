import { distinct, websocketConnectionOf, type ImportResource } from '@mandor/interop-core';

import type { InsomniaWebSocket } from '../document/insomnia-tree.js';
import { outsideCode } from '../outside-code.js';
import { authOf } from './auth-of.js';
import { linesOf, queryLinesOf } from './request-resource.js';
import { withTemplates } from './template-of.js';

/** A `:name` segment, as Insomnia finds it in a url. */
const NAMED_SEGMENT = /\/:([^/?#:]+)/gu;

/** A value as it sits in the url; half a character, which no url holds, is replaced. */
function encoded(literal: string): string {
    return encodeURIComponent(literal.toWellFormed());
}

/**
 * The url Insomnia dials. It keeps a path parameter's value apart and sends it encoded whole; a
 * connection has no place for one, so it goes where the name was, in one pass: what a value says
 * is never taken for a name. A name with no value stays, as Insomnia sends it. A reference or a
 * tag stays as written.
 */
function dialedUrlOf(socket: InsomniaWebSocket): string {
    return socket.url.replace(NAMED_SEGMENT, (segment, name: string) => {
        const value = socket.pathParameters.find((row) => row.name === name)?.value ?? '';

        return value === '' ? segment : `/${outsideCode(value, encoded)}`;
    });
}

/**
 * One WebSocket request of the collection as a connection of the workspace: the address with its
 * path parameters filled in, the headers and the query in their rows, the notes and its own auth.
 * Insomnia keeps no saved messages for it, so none enter. `route` is the id the connection takes,
 * and the name is the one it is called by.
 */
export function websocketResourceOf(
    socket: InsomniaWebSocket,
    sourceId: string,
    route: string,
): ImportResource {
    const auth = authOf(socket.authentication, 'request');
    const mapped = withTemplates({
        url: dialedUrlOf(socket),
        headers: linesOf(socket.headers),
        query: queryLinesOf(socket.parameters),
        description: socket.description,
        auth: auth.auth,
    });

    return websocketConnectionOf(
        {
            ...mapped.value,
            name: socket.name,
            degradations: distinct([...auth.degradations, ...mapped.notes]),
        },
        { kind: 'insomnia', sourceId, route },
    );
}
