import { mkdir } from 'node:fs/promises';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { deleteSavedGraphqlSchema } from '../../src/saved-graphql-schema/delete-saved-graphql-schema.js';
import { listSavedGraphqlSchemas } from '../../src/saved-graphql-schema/list-saved-graphql-schemas.js';
import { SavedGraphqlSchemaMissingError } from '../../src/saved-graphql-schema/saved-graphql-schema-missing-error.js';
import { savedGraphqlSchemaFiles } from '../../src/saved-graphql-schema/saved-graphql-schema-path.js';
import { putSavedGraphqlSchema } from '../../src/saved-graphql-schema/write-saved-graphql-schema.js';
import { fileText, removeRepo, repoWithWorkspace, writeByHand } from './support.js';

let root: string;

beforeEach(async () => {
    root = await repoWithWorkspace();
});

afterEach(async () => {
    await removeRepo(root);
});

describe('deleting a saved GraphQL schema', () => {
    it('removes both of its files', async () => {
        await putSavedGraphqlSchema(root, 'tienda', { id: 'saga', name: 'Saga', sdl: 'a' });

        await deleteSavedGraphqlSchema(root, 'tienda', 'saga');

        expect((await listSavedGraphqlSchemas(root, 'tienda')).schemas).toEqual([]);
        await expect(fileText(root, 'saga', 'yaml')).rejects.toThrow();
        await expect(fileText(root, 'saga', 'sdl')).rejects.toThrow();
    });

    it('removes a `.yaml` whose `.graphql` a cut already took', async () => {
        await writeByHand(root, 'saga', 'yaml', 'name: Saga\n');

        await deleteSavedGraphqlSchema(root, 'tienda', 'saga');

        await expect(fileText(root, 'saga', 'yaml')).rejects.toThrow();
    });

    it('refuses a schema that is not there', async () => {
        await writeByHand(root, 'saga', 'sdl', 'scalar A');

        await expect(deleteSavedGraphqlSchema(root, 'tienda', 'saga')).rejects.toThrow(
            SavedGraphqlSchemaMissingError,
        );
        expect(await fileText(root, 'saga', 'sdl')).toBe('scalar A');
    });

    it('lets through a failure of the disk that is not a missing file', async () => {
        await mkdir(savedGraphqlSchemaFiles(root, 'tienda', 'saga').yaml, { recursive: true });

        const removal = deleteSavedGraphqlSchema(root, 'tienda', 'saga');

        await expect(removal).rejects.toThrow();
        await expect(removal).rejects.not.toBeInstanceOf(SavedGraphqlSchemaMissingError);
    });
});
