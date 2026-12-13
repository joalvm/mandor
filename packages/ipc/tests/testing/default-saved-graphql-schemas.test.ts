import { describe, expect, it } from 'vitest';

import {
    savedGraphqlSchemaImportResultSchema,
    savedGraphqlSchemaListResultSchema,
    savedGraphqlSchemaReadResultSchema,
} from '../../src/index.js';
import { defaultSavedGraphqlSchemas } from '../../src/testing/default-saved-graphql-schemas.js';

const SCOPE = { workspaceId: 'tienda' };
const ZETA = { id: 'zeta', name: 'Zeta', sdl: 'type Query { z: Int }' };
const ALFA = { id: 'alfa', name: 'Alfa', sdl: 'type Query { a: Int }' };

describe('the saved schemas a test gets when it says nothing about them', () => {
    it('starts empty, and no file is ever chosen in a test', async () => {
        const area = defaultSavedGraphqlSchemas();
        const listed = await area.list(SCOPE);
        const imported = await area.import(SCOPE);

        expect(savedGraphqlSchemaListResultSchema.parse(listed)).toEqual({ ok: true, value: [] });
        expect(savedGraphqlSchemaImportResultSchema.parse(imported)).toEqual({
            ok: true,
            value: null,
        });
    });

    it('lists the seed by name, and reads each one whole', async () => {
        const area = defaultSavedGraphqlSchemas([ZETA, ALFA]);
        const read = await area.read({ ...SCOPE, id: 'zeta' });

        await expect(area.list(SCOPE)).resolves.toEqual({
            ok: true,
            value: [
                { id: 'alfa', name: 'Alfa' },
                { id: 'zeta', name: 'Zeta' },
            ],
        });
        expect(savedGraphqlSchemaReadResultSchema.parse(read)).toEqual({ ok: true, value: ZETA });
    });

    /** A window reads back what it wrote, so a test of a rename sees the name it gave. */
    it('keeps a rename and a delete, as main does', async () => {
        const area = defaultSavedGraphqlSchemas([ZETA, ALFA]);

        await expect(area.rename({ ...SCOPE, id: 'zeta', name: 'Beta' })).resolves.toEqual({
            ok: true,
            value: {},
        });
        await expect(area.delete({ ...SCOPE, id: 'alfa' })).resolves.toEqual({
            ok: true,
            value: {},
        });
        await expect(area.list(SCOPE)).resolves.toEqual({
            ok: true,
            value: [{ id: 'zeta', name: 'Beta' }],
        });
    });

    it('refuses a schema that is not there with the code of a missing one', async () => {
        const area = defaultSavedGraphqlSchemas();
        const missing = { ok: false, error: { code: 'graphql-schema-missing' } };

        await expect(area.read({ ...SCOPE, id: 'nada' })).resolves.toMatchObject(missing);
        await expect(area.rename({ ...SCOPE, id: 'nada', name: 'X' })).resolves.toMatchObject(
            missing,
        );
        await expect(area.delete({ ...SCOPE, id: 'nada' })).resolves.toMatchObject(missing);
    });
});
