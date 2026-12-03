import { collectionPlace } from '@mandor/schema';

import { createCollection } from '../collection/create-collection.js';
import { readFolderSettings } from '../collection/read-folder-settings.js';
import { writeFolderSettings } from '../collection/write-folder-settings.js';
import { carriedBy, claimOf, setByHand, settingsPatchOf } from './carried-settings.js';
import { createUnlessTaken } from './create-unless-taken.js';
import { ownFingerprint } from './own-collection.js';
import type { WritableEntry } from './writable-entry.js';

/**
 * Writes the collection the document arrives as, on the route the mapper chose, with its settings.
 * A collection already there with the same origin is updated; its settings are the import's only
 * while the fingerprint they were written with still matches, so one a person set or edited keeps
 * them, and the import only refreshes the name it answers to — writing over them would take what a
 * person chose, so that case says so.
 */
export async function writeCollectionEntry(
    root: string,
    workspaceId: string,
    entry: WritableEntry,
): Promise<void> {
    await createUnlessTaken(() =>
        createCollection(root, workspaceId, {
            id: collectionPlace(entry.route).name,
            name: entry.name,
        }),
    );

    const collection = await readFolderSettings(root, workspaceId, entry.route);
    const origin = entry.resource.origin;

    if (setByHand(collection, origin, ownFingerprint(collection))) {
        await writeFolderSettings(root, workspaceId, entry.route, { name: entry.name });

        return;
    }

    const carried = carriedBy(entry);

    // One write for what the import carries and the origin that owns it: a crash between the two
    // would leave an auth with no owner, and the next import would call it a person's.
    await writeFolderSettings(root, workspaceId, entry.route, {
        name: entry.name,
        ...settingsPatchOf(carried),
        importOrigin: claimOf(origin, ownFingerprint({ name: entry.name, ...carried })),
    });
}
