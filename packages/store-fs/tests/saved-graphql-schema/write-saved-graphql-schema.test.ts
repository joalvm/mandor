import { SEGMENT } from '@mandor/schema';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { FileReadError } from '../../src/disk/file-read-error.js';
import { readSavedGraphqlSchema } from '../../src/saved-graphql-schema/read-saved-graphql-schema.js';
import { SavedGraphqlSchemaMissingError } from '../../src/saved-graphql-schema/saved-graphql-schema-missing-error.js';
import {
    putSavedGraphqlSchema,
    writeSavedGraphqlSchema,
} from '../../src/saved-graphql-schema/write-saved-graphql-schema.js';
import { fileText, ODD_SDL, removeRepo, repoWithWorkspace, writeByHand } from './support.js';

const MAX = 1024;
const origin = { kind: 'mandor', sourceId: 'otra', fingerprint: 'f1' } as const;

let root: string;

beforeEach(async () => {
    root = await repoWithWorkspace();
});

afterEach(async () => {
    await removeRepo(root);
});

describe('writing a saved GraphQL schema', () => {
    it('mints an id for a new schema and keeps its SDL byte for byte', async () => {
        const entry = await writeSavedGraphqlSchema(root, 'tienda', { name: 'Saga', sdl: ODD_SDL });

        expect(SEGMENT.test(entry.id)).toBe(true);
        expect(entry.name).toBe('Saga');
        expect(await fileText(root, entry.id, 'sdl')).toBe(ODD_SDL);
        expect(await fileText(root, entry.id, 'yaml')).toBe('name: Saga\n');
    });

    it('replaces the SDL of a schema that is there and keeps its name', async () => {
        const { id } = await writeSavedGraphqlSchema(root, 'tienda', {
            name: 'Saga',
            sdl: 'scalar A',
        });

        expect(await writeSavedGraphqlSchema(root, 'tienda', { id, sdl: ODD_SDL })).toEqual({
            id,
            name: 'Saga',
        });
        expect(await readSavedGraphqlSchema(root, 'tienda', id, MAX)).toEqual({
            id,
            name: 'Saga',
            sdl: ODD_SDL,
        });
    });

    it('takes a new name with the new SDL when one comes', async () => {
        const { id } = await writeSavedGraphqlSchema(root, 'tienda', {
            name: 'Saga',
            sdl: 'scalar A',
        });

        await writeSavedGraphqlSchema(root, 'tienda', { id, name: 'Pedidos', sdl: 'scalar B' });

        expect(await fileText(root, id, 'yaml')).toBe('name: Pedidos\n');
    });

    it('refuses to replace a schema that is not there, and writes nothing', async () => {
        const write = writeSavedGraphqlSchema(root, 'tienda', { id: 'saga', sdl: 'scalar A' });

        await expect(write).rejects.toThrow(SavedGraphqlSchemaMissingError);
        await expect(fileText(root, 'saga', 'sdl')).rejects.toThrow();
    });

    it('refuses a blank name before it writes', async () => {
        const write = writeSavedGraphqlSchema(root, 'tienda', { name: '  ', sdl: 'scalar A' });

        await expect(write).rejects.toThrow();
    });
});

describe('putting a schema on an id', () => {
    it('keeps the comments and the keys this version does not know', async () => {
        await writeByHand(root, 'saga', 'yaml', '# del equipo\nname: Saga\nfuture: 1\n');
        await writeByHand(root, 'saga', 'sdl', 'scalar A');

        await putSavedGraphqlSchema(root, 'tienda', {
            id: 'saga',
            name: 'Saga 2',
            sdl: 'scalar B',
        });

        expect(await fileText(root, 'saga', 'yaml')).toBe(
            '# del equipo\nname: Saga 2\nfuture: 1\n',
        );
    });

    it('writes the import that claims the schema, and keeps it when a later write names none', async () => {
        await putSavedGraphqlSchema(root, 'tienda', { id: 'saga', name: 'Saga', sdl: 'a', origin });
        await putSavedGraphqlSchema(root, 'tienda', { id: 'saga', name: 'Saga', sdl: 'b' });

        expect(await readSavedGraphqlSchema(root, 'tienda', 'saga', MAX)).toEqual({
            id: 'saga',
            name: 'Saga',
            sdl: 'b',
            origin,
        });
    });

    it('refuses to write over a `.yaml` it cannot read, and leaves both files alone', async () => {
        await writeByHand(root, 'saga', 'yaml', 'name: [');
        await writeByHand(root, 'saga', 'sdl', 'scalar A');

        const put = putSavedGraphqlSchema(root, 'tienda', { id: 'saga', name: 'Saga', sdl: 'b' });

        await expect(put).rejects.toThrow(FileReadError);
        expect(await fileText(root, 'saga', 'yaml')).toBe('name: [');
        expect(await fileText(root, 'saga', 'sdl')).toBe('scalar A');
    });
});
