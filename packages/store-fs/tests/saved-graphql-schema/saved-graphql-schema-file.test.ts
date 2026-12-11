import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { FileReadError } from '../../src/disk/file-read-error.js';
import {
    parseSavedGraphqlSchemaFile,
    readSavedGraphqlSchemaFile,
} from '../../src/saved-graphql-schema/saved-graphql-schema-file.js';
import { SavedGraphqlSchemaMissingError } from '../../src/saved-graphql-schema/saved-graphql-schema-missing-error.js';
import { savedGraphqlSchemaFiles } from '../../src/saved-graphql-schema/saved-graphql-schema-path.js';
import { removeRepo, repoWithWorkspace, writeByHand } from './support.js';

let root: string;

beforeEach(async () => {
    root = await repoWithWorkspace();
});

afterEach(async () => {
    await removeRepo(root);
});

describe('the `.yaml` of a saved GraphQL schema', () => {
    it('validates what the document holds', () => {
        expect(parseSavedGraphqlSchemaFile({ name: 'Saga' })).toMatchObject({ name: 'Saga' });
        expect(() => parseSavedGraphqlSchemaFile({ name: '' })).toThrow();
        expect(() => parseSavedGraphqlSchemaFile('Saga')).toThrow();
    });

    it('reads the document of a schema that is there whole', async () => {
        await writeByHand(root, 'saga', 'yaml', 'name: Saga\n');
        await writeByHand(root, 'saga', 'sdl', 'scalar A');

        const read = await readSavedGraphqlSchemaFile(
            savedGraphqlSchemaFiles(root, 'tienda', 'saga'),
            'saga',
        );

        expect(read.value).toMatchObject({ name: 'Saga' });
    });

    it('counts either file missing as no schema', async () => {
        await writeByHand(root, 'saga', 'yaml', 'name: Saga\n');

        const read = readSavedGraphqlSchemaFile(
            savedGraphqlSchemaFiles(root, 'tienda', 'saga'),
            'saga',
        );

        await expect(read).rejects.toThrow(SavedGraphqlSchemaMissingError);
    });

    it('refuses a document that is there and cannot be read, instead of writing over it', async () => {
        await writeByHand(root, 'saga', 'yaml', 'name: ""\n');
        await writeByHand(root, 'saga', 'sdl', 'scalar A');

        const read = readSavedGraphqlSchemaFile(
            savedGraphqlSchemaFiles(root, 'tienda', 'saga'),
            'saga',
        );

        await expect(read).rejects.toThrow(FileReadError);
    });
});
