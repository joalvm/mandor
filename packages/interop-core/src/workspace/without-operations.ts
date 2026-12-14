import { OPERATION_ITEM_KIND } from '@mandor/schema';

import type { WorkspaceData, WorkspaceFolderNode } from './workspace-data.js';

/**
 * The workspace as a document can say it. A GraphQL operation of a socket has no place in one: it
 * is neither a request a path answers to nor a message a channel carries, and written as a
 * message it would speak keys no document allows. The formats say it as not written, so what
 * they are handed never carries it.
 */
export function withoutOperations(workspace: WorkspaceData): WorkspaceData {
    return { ...workspace, collections: workspace.collections.map(levelWithoutOperations) };
}

function levelWithoutOperations(level: WorkspaceFolderNode): WorkspaceFolderNode {
    return {
        ...level,
        folders: level.folders.map(levelWithoutOperations),
        items: level.items.filter((item) => item.kind !== OPERATION_ITEM_KIND),
    };
}
