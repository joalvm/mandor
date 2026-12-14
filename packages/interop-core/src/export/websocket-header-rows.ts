import type { Connection, RequestLine } from '@mandor/schema';

import { namedRowsOf, type NamedRow } from './named-rows-of.js';

/** The header both Insomnia and Bruno send the subprotocols in, having no field of their own. */
export const SUBPROTOCOL_HEADER = 'Sec-WebSocket-Protocol';

/**
 * The headers of the handshake as a document lists them: the ones the connection has, in their
 * order and the ones switched off where they are, then the subprotocols it offers as the one
 * header the handshake carries them in. `rowsOf` writes each row the way the format keeps it.
 */
export function websocketHeaderRows(
    connection: Pick<Connection, 'headers' | 'websocket'>,
    rowsOf: (lines: readonly RequestLine[]) => NamedRow[] = namedRowsOf,
): NamedRow[] {
    const protocols = connection.websocket?.subprotocols ?? [];
    const offered =
        protocols.length === 0 ? [] : [{ name: SUBPROTOCOL_HEADER, value: protocols.join(', ') }];

    return [...rowsOf(connection.headers), ...offered];
}
