import { describe, expect, it } from 'vitest';

import { wsGraphqlSchemaRequestSchema } from '../../src/index.js';

describe('the ws payload that asks for a schema', () => {
    /** The url travels as written: only main knows what `{{host}}` is for this environment. */
    it('accepts the url as written and the environment the connection dials with', () => {
        const request = {
            connectionId: 'gateway',
            workspaceId: 'payments',
            environmentId: 'staging',
            url: 'wss://{{host}}/graphql',
        };

        expect(wsGraphqlSchemaRequestSchema.parse(request)).toEqual(request);
    });

    it('accepts a connection that dials with no environment', () => {
        const parsed = wsGraphqlSchemaRequestSchema.parse({
            connectionId: 'gateway',
            workspaceId: 'payments',
            environmentId: null,
            url: 'ws://localhost:4000/graphql',
        });

        expect(parsed.environmentId).toBeNull();
    });

    it('rejects a url that is not a websocket one, and a payload that brings its own schema', () => {
        const http = wsGraphqlSchemaRequestSchema.safeParse({
            connectionId: 'gateway',
            workspaceId: 'payments',
            environmentId: null,
            url: 'ftp://example.com',
        });
        const extra = wsGraphqlSchemaRequestSchema.safeParse({
            connectionId: 'gateway',
            workspaceId: 'payments',
            environmentId: null,
            url: 'ws://localhost:4000',
            introspection: {},
        });

        expect(http.success).toBe(false);
        expect(extra.success).toBe(false);
    });
});
