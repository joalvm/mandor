import {
    importPlan,
    leaveOutUnstored,
    resourcesInScope,
    type FolderSetting,
    type ImportPlan,
    type ImportPlanEntry,
    type InteropRead,
    type InteropScope,
    type StorableKind,
} from '@mandor/interop-core';
import { newId } from '@mandor/schema';

import { titleOfDoc } from '../doc/doc-parts.js';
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

/** A doc named as the app will show it: the title of its front matter, or else its file name. */
function docNamedAsStored(entry: ImportPlanEntry): ImportPlanEntry {
    const { resource } = entry;
    const text = resource?.fields['text'];

    if (entry.place !== 'doc' || resource === null || typeof text !== 'string') {
        return entry;
    }

    const name = titleOfDoc(text, entry.route);

    return { ...entry, name, resource: { ...resource, name } };
}

/**
 * The plan names each doc as the app will show it once it is written. The name a document gives
 * its doc is not kept: on disk the title is the one in the text, and a preview that promised
 * another would be telling something that never shows.
 */
function docsNamedAsStored(plan: ImportPlan): ImportPlan {
    return { ...plan, entries: plan.entries.map(docNamedAsStored) };
}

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
            docsNamedAsStored(leaveOutUnstored(plan, stores, folderSettings)),
            (await readGlobals(root)).variables,
        ),
    };
}
