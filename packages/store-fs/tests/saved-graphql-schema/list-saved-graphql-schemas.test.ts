import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { listSavedGraphqlSchemas } from '../../src/saved-graphql-schema/list-saved-graphql-schemas.js';
import { savedGraphqlSchemasDir } from '../../src/saved-graphql-schema/saved-graphql-schema-path.js';
import { putSavedGraphqlSchema } from '../../src/saved-graphql-schema/write-saved-graphql-schema.js';
import { removeRepo, repoWithWorkspace, writeByHand } from './support.js';

const origin = { kind: 'mandor', sourceId: 'otra', fingerprint: 'f1' } as const;

let root: string;

beforeEach(async () => {
    root = await repoWithWorkspace();
});

afterEach(async () => {
    await removeRepo(root);
});

describe('listing the saved GraphQL schemas of a workspace', () => {
    it('has none for a workspace that never kept one', async () => {
        expect(await listSavedGraphqlSchemas(root, 'tienda')).toEqual({
            schemas: [],
            warnings: [],
        });
    });

    it('lists each schema by name, with the import that wrote it', async () => {
        await putSavedGraphqlSchema(root, 'tienda', { id: 'saga', name: 'Saga', sdl: 'a', origin });
        await putSavedGraphqlSchema(root, 'tienda', { id: 'alta', name: 'Alta', sdl: 'b' });

        expect(await listSavedGraphqlSchemas(root, 'tienda')).toEqual({
            schemas: [
                { id: 'alta', name: 'Alta' },
                { id: 'saga', name: 'Saga', origin },
            ],
            warnings: [],
        });
    });

    it('leaves out a schema missing either of its two files', async () => {
        await writeByHand(root, 'solo-yaml', 'yaml', 'name: Solo\n');
        await writeByHand(root, 'solo-sdl', 'sdl', 'scalar A');

        expect((await listSavedGraphqlSchemas(root, 'tienda')).schemas).toEqual([]);
    });

    it('leaves out files whose name is no id', async () => {
        const dir = savedGraphqlSchemasDir(root, 'tienda');

        await putSavedGraphqlSchema(root, 'tienda', { id: 'saga', name: 'Saga', sdl: 'a' });
        await writeFile(join(dir, 'Mi Saga.yaml'), 'name: Otra\n');
        await writeFile(join(dir, 'Mi Saga.graphql'), 'scalar A');
        await writeFile(join(dir, 'leeme.md'), '# nada');

        expect((await listSavedGraphqlSchemas(root, 'tienda')).schemas).toEqual([
            { id: 'saga', name: 'Saga' },
        ]);
    });

    it('warns of a schema whose `.yaml` cannot be read, and lists the rest', async () => {
        await putSavedGraphqlSchema(root, 'tienda', { id: 'saga', name: 'Saga', sdl: 'a' });
        await writeByHand(root, 'rota', 'yaml', 'name: [');
        await writeByHand(root, 'rota', 'sdl', 'scalar A');

        const { schemas, warnings } = await listSavedGraphqlSchemas(root, 'tienda');

        expect(schemas).toEqual([{ id: 'saga', name: 'Saga' }]);
        expect(warnings).toHaveLength(1);
        expect(warnings[0]?.path).toMatch(/rota\.yaml$/u);
    });
});
