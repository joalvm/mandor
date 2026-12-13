import { describe, expect, it } from 'vitest';

import { savedGraphqlSchemaRenameRequestSchema } from '../../src/index.js';

describe('the saved-graphql-schema:rename request', () => {
    it('accepts the schema and the name it takes', () => {
        const parsed = savedGraphqlSchemaRenameRequestSchema.parse({
            workspaceId: 'tienda',
            id: 'saga',
            name: 'Tienda v2',
        });

        expect(parsed).toEqual({ workspaceId: 'tienda', id: 'saga', name: 'Tienda v2' });
    });

    it('rejects a blank name and an id that could leave the folder', () => {
        const wrong = [
            { id: 'saga', name: '  ' },
            { id: '../saga', name: 'Saga' },
        ];

        for (const request of wrong) {
            expect(
                savedGraphqlSchemaRenameRequestSchema.safeParse({ workspaceId: 't', ...request })
                    .success,
            ).toBe(false);
        }
    });
});
