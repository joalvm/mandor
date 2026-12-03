import { sep } from 'node:path';

import { collectionDir } from '@mandor/store-fs';

/** The origin a run reads, and the workspace whose collections it runs. */
export type RunPlace = { root: string; workspaceId: string };

/**
 * A message of the disk told from inside the work: the folders of the machine above the
 * collections, or above the origin, are taken out. What a run tells is printed and kept by CI.
 */
export function withoutRoot(text: string, { root, workspaceId }: RunPlace): string {
    return text
        .replaceAll(`${collectionDir(root, workspaceId)}${sep}`, '')
        .replaceAll(`${root}${sep}`, '')
        .replaceAll(root, '');
}
