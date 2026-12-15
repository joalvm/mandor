import { describe, expect, it } from 'vitest';

import { graphqlSchemaKeptSchema } from '../../src/graphql/graphql-schema-kept.js';

const CACHE = { fetchedAt: '2026-10-01T14:02:00.000Z', introspection: { __schema: {} } };

describe('a schema kept for a server, as it crosses to the window', () => {
    it('carries the key it is kept under beside the schema', () => {
        const kept = { key: 'f'.repeat(64), cache: CACHE };

        expect(graphqlSchemaKeptSchema.parse(kept)).toEqual(kept);
    });

    it.each([
        ['no sha-256', { key: 'F'.repeat(64), cache: CACHE }],
        ['no schema', { key: 'f'.repeat(64) }],
        ['more than it says', { key: 'f'.repeat(64), cache: CACHE, place: 'tab' }],
    ])('refuses one with %s', (_name, kept) => {
        expect(graphqlSchemaKeptSchema.safeParse(kept).success).toBe(false);
    });
});
