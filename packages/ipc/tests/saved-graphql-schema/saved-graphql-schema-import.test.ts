import { describe, expect, it } from 'vitest';

import {
    savedGraphqlSchemaImportRequestSchema,
    savedGraphqlSchemaImportResultSchema,
} from '../../src/index.js';

describe('the saved-graphql-schema:import call', () => {
    it('names the workspace, and the schema to replace only when there is one', () => {
        expect(savedGraphqlSchemaImportRequestSchema.parse({ workspaceId: 'tienda' })).toEqual({
            workspaceId: 'tienda',
        });
        expect(
            savedGraphqlSchemaImportRequestSchema.parse({
                workspaceId: 'tienda',
                replaceId: 'saga',
            }),
        ).toEqual({ workspaceId: 'tienda', replaceId: 'saga' });
    });

    /** Main asks the system for the file: a path from the window is never what it reads. */
    it('carries no path across', () => {
        const parsed = savedGraphqlSchemaImportRequestSchema.parse({
            workspaceId: 'tienda',
            path: '/etc/passwd',
        });

        expect(parsed).toEqual({ workspaceId: 'tienda' });
    });

    it('answers with the schema kept, or null when nobody chose a file', () => {
        expect(
            savedGraphqlSchemaImportResultSchema.parse({ ok: true, value: { id: 'a', name: 'A' } }),
        ).toEqual({ ok: true, value: { id: 'a', name: 'A' } });
        expect(savedGraphqlSchemaImportResultSchema.parse({ ok: true, value: null })).toEqual({
            ok: true,
            value: null,
        });
    });

    it('rejects a replaced id that is not one segment', () => {
        expect(
            savedGraphqlSchemaImportRequestSchema.safeParse({ workspaceId: 't', replaceId: '../a' })
                .success,
        ).toBe(false);
    });
});
