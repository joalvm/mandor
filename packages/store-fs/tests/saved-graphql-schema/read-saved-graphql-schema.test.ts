import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { FileReadError } from '../../src/disk/file-read-error.js';
import { readSavedGraphqlSchema } from '../../src/saved-graphql-schema/read-saved-graphql-schema.js';
import { SavedGraphqlSchemaMissingError } from '../../src/saved-graphql-schema/saved-graphql-schema-missing-error.js';
import { SavedGraphqlSchemaTooLargeError } from '../../src/saved-graphql-schema/saved-graphql-schema-too-large-error.js';
import { ODD_SDL, removeRepo, repoWithWorkspace, writeByHand } from './support.js';

let root: string;

beforeEach(async () => {
    root = await repoWithWorkspace();
});

afterEach(async () => {
    await removeRepo(root);
});

async function writeSaga(sdl: string): Promise<void> {
    await writeByHand(root, 'saga', 'yaml', 'name: Saga\n');
    await writeByHand(root, 'saga', 'sdl', sdl);
}

describe('reading a saved GraphQL schema', () => {
    it('reads the SDL exactly as it sits on disk, and no origin it never had', async () => {
        await writeSaga(ODD_SDL);

        const schema = await readSavedGraphqlSchema(root, 'tienda', 'saga', 1024);

        expect(schema).toEqual({ id: 'saga', name: 'Saga', sdl: ODD_SDL });
        expect(schema).not.toHaveProperty('origin');
    });

    it('reads an SDL of exactly the size it may have', async () => {
        await writeSaga('scalar A');

        expect((await readSavedGraphqlSchema(root, 'tienda', 'saga', 8)).sdl).toBe('scalar A');
    });

    it('refuses an SDL past the size it may have, saying how large it is', async () => {
        await writeSaga('scalar AB');

        const read = readSavedGraphqlSchema(root, 'tienda', 'saga', 8);

        await expect(read).rejects.toThrow(SavedGraphqlSchemaTooLargeError);
        await expect(read).rejects.toMatchObject({ id: 'saga', bytes: 9, maxBytes: 8 });
    });

    it('counts a `.yaml` without its `.graphql` as no schema', async () => {
        await writeByHand(root, 'saga', 'yaml', 'name: Saga\n');

        const read = readSavedGraphqlSchema(root, 'tienda', 'saga', 1024);

        await expect(read).rejects.toThrow(SavedGraphqlSchemaMissingError);
        await expect(read).rejects.toMatchObject({ id: 'saga' });
    });

    it('counts a `.graphql` without its `.yaml` as no schema', async () => {
        await writeByHand(root, 'saga', 'sdl', 'scalar A');

        await expect(readSavedGraphqlSchema(root, 'tienda', 'saga', 1024)).rejects.toThrow(
            SavedGraphqlSchemaMissingError,
        );
    });

    it('refuses a `.yaml` that is there and does not say a name', async () => {
        await writeByHand(root, 'saga', 'yaml', 'name: ""\n');
        await writeByHand(root, 'saga', 'sdl', 'scalar A');

        await expect(readSavedGraphqlSchema(root, 'tienda', 'saga', 1024)).rejects.toThrow(
            FileReadError,
        );
    });
});
