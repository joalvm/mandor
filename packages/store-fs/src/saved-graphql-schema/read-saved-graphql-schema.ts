import { open } from 'node:fs/promises';

import type { SavedGraphqlSchema } from '@mandor/schema';

import { withOpenFileSlot } from '../disk/open-file-slot.js';
import { readSavedGraphqlSchemaFile } from './saved-graphql-schema-file.js';
import { savedGraphqlSchemaFiles } from './saved-graphql-schema-path.js';
import { SavedGraphqlSchemaTooLargeError } from './saved-graphql-schema-too-large-error.js';

/**
 * One saved schema with its SDL exactly as it sits on disk. An SDL past `maxBytes` is refused by
 * the size of the open file, before a byte of it is read: parsing holds it many times over.
 */
export async function readSavedGraphqlSchema(
    root: string,
    workspaceId: string,
    id: string,
    maxBytes: number,
): Promise<SavedGraphqlSchema> {
    const files = savedGraphqlSchemaFiles(root, workspaceId, id);
    const { value } = await readSavedGraphqlSchemaFile(files, id);
    const sdl = await withOpenFileSlot(() => sdlOf(files.sdl, id, maxBytes));

    return {
        id,
        name: value.name,
        sdl,
        ...(value.origin === undefined ? {} : { origin: value.origin }),
    };
}

/** The size is asked of the handle the text is read from, so a file swapped in between cannot pass. */
async function sdlOf(path: string, id: string, maxBytes: number): Promise<string> {
    const handle = await open(path, 'r');

    try {
        const { size } = await handle.stat();

        if (size > maxBytes) {
            throw new SavedGraphqlSchemaTooLargeError(id, size, maxBytes);
        }

        return await handle.readFile('utf8');
    } finally {
        await handle.close();
    }
}
