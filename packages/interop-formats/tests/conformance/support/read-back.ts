import {
    importPlan,
    leaveOutUnstored,
    resourcesInScope,
    type FolderSetting,
    type InteropFormat,
    type StorableKind,
    type WorkspaceData,
} from '@mandor/interop-core';
import type { WorkspaceKind } from '@mandor/schema';

import { workspaceOfPlan } from './stored-workspace.js';

/**
 * What each app keeps of an import, as its `main/formats.ts` says: the kinds of leaf it stores
 * and the settings its folders have. Copied here because a test of this package does not reach
 * the apps; the e2e of each app is where the two meet.
 */
const KEEPS: Record<
    WorkspaceKind,
    { stores: readonly StorableKind[]; folderSettings: readonly FolderSetting[] }
> = {
    sync: { stores: ['request'], folderSettings: ['description', 'variables', 'auth', 'headers'] },
    async: { stores: ['message', 'connection'], folderSettings: ['description', 'variables'] },
};

/** The ids an import mints for what is new: any, as long as each is its own. */
function counter(): () => string {
    let next = 0;

    return () => {
        next += 1;

        return `minted-${String(next)}`;
    };
}

/**
 * A workspace written with a format and read back the way an import reads it: text out, the
 * codec's read, the plan against an empty workspace, what the app keeps, and the workspace that
 * leaves. No disk in between.
 */
export async function readBack(
    format: InteropFormat,
    app: WorkspaceKind,
    data: WorkspaceData,
): Promise<WorkspaceData> {
    const codec = await format.load();
    const files = codec
        .documentsOf(data)
        .map(({ path, document }) => ({ path, text: codec.textOf(document) }));
    const read = await codec.read(files, 'workspace');
    const { stores, folderSettings } = KEEPS[app];
    const plan = importPlan(resourcesInScope(read.resources, 'workspace'), [], counter());

    return workspaceOfPlan(read.name, leaveOutUnstored(plan, stores, folderSettings));
}
