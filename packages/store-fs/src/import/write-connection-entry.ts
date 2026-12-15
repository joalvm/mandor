import {
    CONNECTION_TRANSPORTS,
    connectionEnvironmentOf,
    connectionExtrasOf,
    type ConnectionTransport,
} from '@mandor/schema';

import { createConnection } from '../connection/create-connection.js';
import { updateConnection } from '../connection/update-connection.js';
import type { WritableEntry } from './writable-entry.js';

/**
 * Writes one connection of an import: created from what the document carries, or updated in
 * place when the plan found it already there. The headers, query, notes, auth, settings,
 * environment and scripts come as the document had them; a part that is not valid is left out.
 */
export async function writeConnectionEntry(
    root: string,
    workspaceId: string,
    entry: WritableEntry,
): Promise<void> {
    const origin = entry.resource.origin;
    const extras = connectionExtrasOf(entry.resource.fields);
    const url = connectionUrl(entry);
    const written = {
        ...connectionValues(entry),
        ...extras,
        ...connectionEnvironmentOf(entry.resource.fields),
        headers: extras.headers ?? [],
    };

    if (entry.class === 'update') {
        await updateConnection(root, workspaceId, entry.route, {
            ...written,
            ...(url === '' ? {} : { url }),
            origin,
        });

        return;
    }

    // The route is the id: a later import of the same document finds the connection by it.
    await createConnection(root, workspaceId, { ...written, id: entry.route, url, origin });
}

/** What the connection write manages: the name, and the transport it goes with; an unknown one is the websocket. */
function connectionValues(entry: WritableEntry): {
    name: string;
    transport: ConnectionTransport;
} {
    const fields = entry.resource.fields;

    return {
        name: typeof fields['name'] === 'string' ? fields['name'] : entry.name,
        transport:
            CONNECTION_TRANSPORTS.find((transport) => transport === fields['transport']) ??
            'websocket',
    };
}

function connectionUrl(entry: WritableEntry): string {
    const url = entry.resource.fields['url'];

    return typeof url === 'string' ? url : '';
}
