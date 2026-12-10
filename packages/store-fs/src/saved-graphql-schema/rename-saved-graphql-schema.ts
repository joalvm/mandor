import { savedGraphqlSchemaFileSchema, type SavedGraphqlSchemaEntry } from '@mandor/schema';

import { writeDocument } from '../disk/write-document.js';
import { readSavedGraphqlSchemaFile } from './saved-graphql-schema-file.js';
import { savedGraphqlSchemaFiles } from './saved-graphql-schema-path.js';

/** Gives a schema another name, inside its own `.yaml`: the SDL is not touched, nor the comments. */
export async function renameSavedGraphqlSchema(
    root: string,
    workspaceId: string,
    id: string,
    name: string,
): Promise<SavedGraphqlSchemaEntry> {
    const files = savedGraphqlSchemaFiles(root, workspaceId, id);
    const valid = savedGraphqlSchemaFileSchema.shape.name.parse(name);
    const { document } = await readSavedGraphqlSchemaFile(files, id);

    await writeDocument(files.yaml, document, { name: valid });

    return { id, name: valid };
}
