import { childPath, type CollectionItem, newId, parseCollectionItem } from '@mandor/schema';
import {
    createCollectionItem,
    editItem,
    itemFile,
    nodePlaces,
    readHashed,
    writeItem,
} from '@mandor/store-fs';

import type { AppName } from '../repos/app-names.js';
import { asRead } from './as-read.js';
import type { McpContext } from './mcp-context.js';
import { assertGroup, findNode, nodeIdOf } from './node-place.js';
import { assertApp } from './workspace-app.js';
import { type Committed, writtenInRepo } from './written-in-repo.js';

/** An item written: the id it goes by and the hash its next edit hands back. */
export type WrittenItem = { id: string; hash: string } & Committed;

/** Where a new item goes and what it is, already checked: nothing is written for a bad one. */
export type NewItem = { app: AppName; parent: string; item: CollectionItem };

/**
 * Makes an item under a collection or folder, whole, in one commit. The id is drawn here, as the
 * app draws it, and the name is what a person reads.
 */
export async function createItem(context: McpContext, created: NewItem): Promise<WrittenItem> {
    const place = await findNode(context, created.parent);
    const { repo, workspace } = place.found;
    const id = newId();
    const path = childPath(place.path, id);
    const { item } = created;

    assertApp(place.found, created.app);

    return writtenInRepo({
        repo,
        ended: context.ended,
        paths: nodePlaces(repo.root, workspace.id, path),
        change: () => ({ kind: 'create-item', name: item.name }),
        work: async () => {
            await assertGroup(place);
            await createCollectionItem(repo.root, workspace.id, place.path, {
                id,
                kind: item.kind,
                name: item.name,
            });
            await writeItem(repo.root, workspace.id, path, item);

            const { hash } = await readHashed(
                itemFile(repo.root, workspace.id, path),
                parseCollectionItem,
            );

            return { id: nodeIdOf(workspace.id, path), hash };
        },
    });
}

/** An edit of an item: the hash of the read it was made from, and what the item becomes. */
export type ItemUpdate = {
    app: AppName;
    id: string;
    expectedHash: string;
    change: (item: CollectionItem) => CollectionItem;
};

/**
 * Edits an item that still says what the agent read, inside its own file, in one commit. A file
 * saved since is refused and stays as it was saved.
 */
export async function updateItem(context: McpContext, update: ItemUpdate): Promise<WrittenItem> {
    const place = await findNode(context, update.id);
    const { repo, workspace } = place.found;

    assertApp(place.found, update.app);

    return writtenInRepo({
        repo,
        ended: context.ended,
        paths: nodePlaces(repo.root, workspace.id, place.path),
        change: ({ name }) => ({ kind: 'update-item', name }),
        work: async () => {
            const edited = await asRead(update.id, () =>
                editItem(repo.root, workspace.id, place.path, {
                    expectedHash: update.expectedHash,
                    change: update.change,
                }),
            );

            return { id: update.id, hash: edited.hash, name: edited.value.name };
        },
    });
}

/** Refuses an item of another kind than the tool writes: a message never becomes a request. */
export function assertKind(item: CollectionItem, kind: string, id: string): void {
    if (item.kind !== kind) {
        throw new Error(`"${id}" is a ${item.kind}, not a ${kind}.`);
    }
}
