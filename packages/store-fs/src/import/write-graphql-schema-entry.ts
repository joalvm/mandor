import { putSavedGraphqlSchema } from '../saved-graphql-schema/write-saved-graphql-schema.js';
import type { WritableEntry } from './writable-entry.js';

/**
 * Writes one GraphQL schema of the document on the id the plan chose, with the import that claims
 * it: a schema an earlier import wrote is edited inside its own `.yaml`, so its comments survive.
 */
export async function writeGraphqlSchemaEntry(
    root: string,
    workspaceId: string,
    entry: WritableEntry,
): Promise<void> {
    const { name, sdl } = entry.resource.fields;

    if (typeof name !== 'string' || typeof sdl !== 'string') {
        throw new Error(`the GraphQL schema ${entry.route} carries no name or no SDL`);
    }

    await putSavedGraphqlSchema(root, workspaceId, {
        id: entry.route,
        name,
        sdl,
        origin: entry.resource.origin,
    });
}
