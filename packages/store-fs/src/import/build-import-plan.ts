import {
    importPlan,
    leaveOutUnstored,
    resourcesInScope,
    type FolderSetting,
    type ImportPlan,
    type InteropRead,
    type InteropScope,
    type StorableKind,
} from '@mandor/interop-core';
import { newId } from '@mandor/schema';

import { readGlobals } from '../globals/read-globals.js';
import { withGlobalClashes } from './global-clashes.js';
import { holdSecrets, type HeldSecrets } from './held-secrets.js';
import { existingResourcesOf } from './import-existing.js';

/** What an app keeps of an import: the kinds of leaf it stores and the settings of its folders. */
export type ImportKeeps = {
    stores: readonly StorableKind[];
    folderSettings: readonly FolderSetting[];
};

/** What a plan is built against, besides the document. */
export type ImportPlanAsk = ImportKeeps & {
    scope: InteropScope;
    /** The workspace the plan is compared with; none compares with nothing, as a new one. */
    workspaceId?: string | undefined;
    /** Takes the values of the secrets the document brings, which the plan carries blank. */
    held: HeldSecrets;
};

/** An import ready to be read and accepted: the name the document gave itself, and its plan. */
export type BuiltImportPlan = { name: string; plan: ImportPlan };

/**
 * The whole difference a document read would make in a workspace, without touching disk. What
 * the document holds that the app keeps no place for stays in the plan, unmarked and with its
 * reason; a global the origin already has with another value says it keeps that value. The plan
 * may travel where a secret may not, so their values stay behind in `held`.
 */
export async function buildImportPlan(
    root: string,
    read: InteropRead,
    { scope, workspaceId, stores, folderSettings, held }: ImportPlanAsk,
): Promise<BuiltImportPlan> {
    const existing = workspaceId === undefined ? [] : await existingResourcesOf(root, workspaceId);

    // The scope cuts both sides of the diff: what the document brings beyond it is not written,
    // and what the workspace holds beyond it is not a removal.
    const plan = importPlan(
        resourcesInScope(holdSecrets(read.resources, held), scope),
        resourcesInScope(existing, scope),
        newId,
    );

    return {
        name: read.name,
        plan: withGlobalClashes(
            leaveOutUnstored(plan, stores, folderSettings),
            (await readGlobals(root)).variables,
        ),
    };
}
