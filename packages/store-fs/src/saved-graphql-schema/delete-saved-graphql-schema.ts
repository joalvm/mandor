import { rm } from 'node:fs/promises';

import { isMissing } from '../disk/is-missing.js';
import { SavedGraphqlSchemaMissingError } from './saved-graphql-schema-missing-error.js';
import { savedGraphqlSchemaFiles } from './saved-graphql-schema-path.js';

/**
 * Removes one schema. The `.yaml` goes first, which takes it off every list at once: a cut after
 * it leaves a `.graphql` nobody lists, the same orphan a cut in a write leaves.
 */
export async function deleteSavedGraphqlSchema(
    root: string,
    workspaceId: string,
    id: string,
): Promise<void> {
    const files = savedGraphqlSchemaFiles(root, workspaceId, id);

    try {
        await rm(files.yaml);
    } catch (error) {
        if (isMissing(error)) {
            throw new SavedGraphqlSchemaMissingError(id);
        }

        throw error;
    }

    await rm(files.sdl, { force: true });
}
