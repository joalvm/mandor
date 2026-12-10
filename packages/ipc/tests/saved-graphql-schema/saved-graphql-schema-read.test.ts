import { describe, expect, it } from 'vitest';

import {
    savedGraphqlSchemaReadRequestSchema,
    savedGraphqlSchemaReadResultSchema,
} from '../../src/index.js';

const SDL = 'type Query {\r\n\tping: String  \n}\n';

describe('the saved-graphql-schema:read call', () => {
    it('answers with the SDL byte for byte', () => {
        const answer = savedGraphqlSchemaReadResultSchema.parse({
            ok: true,
            value: { id: 'saga', name: 'Saga', sdl: SDL },
        });

        expect(answer).toEqual({ ok: true, value: { id: 'saga', name: 'Saga', sdl: SDL } });
    });

    /** The import that wrote a schema is a claim of the workspace; the window has no use for it. */
    it('leaves the origin of the schema behind', () => {
        const answer = savedGraphqlSchemaReadResultSchema.parse({
            ok: true,
            value: {
                id: 'saga',
                name: 'Saga',
                sdl: SDL,
                origin: { kind: 'mandor', sourceId: 't' },
            },
        });

        expect(answer).toEqual({ ok: true, value: { id: 'saga', name: 'Saga', sdl: SDL } });
    });

    it('rejects an id that could leave the folder of the schemas', () => {
        for (const id of ['../../etc', 'a/b', 'Saga', '']) {
            expect(
                savedGraphqlSchemaReadRequestSchema.safeParse({ workspaceId: 'tienda', id })
                    .success,
            ).toBe(false);
        }
    });
});
