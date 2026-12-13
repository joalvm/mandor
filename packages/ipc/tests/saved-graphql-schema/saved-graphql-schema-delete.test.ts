import { describe, expect, it } from 'vitest';

import { savedGraphqlSchemaDeleteRequestSchema } from '../../src/index.js';

describe('the saved-graphql-schema:delete request', () => {
    it('names the workspace and the schema', () => {
        expect(
            savedGraphqlSchemaDeleteRequestSchema.parse({ workspaceId: 'tienda', id: 'saga' }),
        ).toEqual({ workspaceId: 'tienda', id: 'saga' });
    });

    it('rejects an id that could leave the folder', () => {
        expect(
            savedGraphqlSchemaDeleteRequestSchema.safeParse({ workspaceId: 't', id: 'a/b' })
                .success,
        ).toBe(false);
    });
});
