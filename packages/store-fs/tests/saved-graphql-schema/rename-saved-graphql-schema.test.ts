import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { renameSavedGraphqlSchema } from '../../src/saved-graphql-schema/rename-saved-graphql-schema.js';
import { SavedGraphqlSchemaMissingError } from '../../src/saved-graphql-schema/saved-graphql-schema-missing-error.js';
import { fileText, ODD_SDL, removeRepo, repoWithWorkspace, writeByHand } from './support.js';

let root: string;

beforeEach(async () => {
    root = await repoWithWorkspace();
    await writeByHand(root, 'saga', 'yaml', '# del equipo\nname: Saga\n');
    await writeByHand(root, 'saga', 'sdl', ODD_SDL);
});

afterEach(async () => {
    await removeRepo(root);
});

describe('renaming a saved GraphQL schema', () => {
    it('changes only the name, and leaves the comments and the SDL as they were', async () => {
        expect(await renameSavedGraphqlSchema(root, 'tienda', 'saga', 'Pedidos')).toEqual({
            id: 'saga',
            name: 'Pedidos',
        });
        expect(await fileText(root, 'saga', 'yaml')).toBe('# del equipo\nname: Pedidos\n');
        expect(await fileText(root, 'saga', 'sdl')).toBe(ODD_SDL);
    });

    it('refuses a blank name and keeps the old one', async () => {
        await expect(renameSavedGraphqlSchema(root, 'tienda', 'saga', '')).rejects.toThrow();
        expect(await fileText(root, 'saga', 'yaml')).toBe('# del equipo\nname: Saga\n');
    });

    it('refuses a schema that is not there', async () => {
        await expect(renameSavedGraphqlSchema(root, 'tienda', 'otra', 'Otra')).rejects.toThrow(
            SavedGraphqlSchemaMissingError,
        );
    });
});
