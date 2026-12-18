import { connectionWrittenOf } from '@mandor/interop-core';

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
    const { url, ...written } = connectionWrittenOf(entry.name, entry.resource.fields);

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
