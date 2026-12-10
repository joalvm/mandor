import { describe, expect, it } from 'vitest';

import {
    savedGraphqlSchemaListRequestSchema,
    savedGraphqlSchemaListResultSchema,
} from '../../src/index.js';

describe('the saved-graphql-schema:list call', () => {
    it('names the workspace and answers with the schemas by id and name', () => {
        const request = savedGraphqlSchemaListRequestSchema.parse({ workspaceId: 'tienda' });
        const answer = savedGraphqlSchemaListResultSchema.parse({
            ok: true,
            value: [{ id: 'saga', name: 'Saga' }],
        });

        expect(request).toEqual({ workspaceId: 'tienda' });
        expect(answer).toEqual({ ok: true, value: [{ id: 'saga', name: 'Saga' }] });
    });

    /** A list never pays for an SDL: one that carries it is not what main sends. */
    it('drops an SDL that rides along with an entry', () => {
        const answer = savedGraphqlSchemaListResultSchema.parse({
            ok: true,
            value: [{ id: 'saga', name: 'Saga', sdl: 'type Query { a: Int }' }],
        });

        expect(answer).toEqual({ ok: true, value: [{ id: 'saga', name: 'Saga' }] });
    });

    it('rejects a workspace that is not one segment', () => {
        expect(savedGraphqlSchemaListRequestSchema.safeParse({ workspaceId: '../x' }).success).toBe(
            false,
        );
    });
});
