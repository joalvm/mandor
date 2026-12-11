import { describe, expect, it } from 'vitest';

import {
    DEFAULT_GRAPHQL_OPTIONS,
    GRAPHQL_PROTOCOL_CHOICES,
    graphqlOptionsSchema,
} from '../../src/connection/graphql-options.js';
import { parseConnection } from '../../src/index.js';

describe('DEFAULT_GRAPHQL_OPTIONS', () => {
    it('lets the server pick the protocol, sends no params, waits ten seconds for the ack and pings never', () => {
        expect(DEFAULT_GRAPHQL_OPTIONS).toEqual({
            ackTimeoutMs: 10_000,
            connectionParams: '',
            pingIntervalMs: 0,
            protocol: 'auto',
        });
    });
});

describe('the protocol a GraphQL connection speaks', () => {
    /** `auto` offers both and uses the one the server chose; the other two pin one. */
    it('is automatic or one of the two protocols, nothing else', () => {
        expect(GRAPHQL_PROTOCOL_CHOICES).toEqual(['auto', 'graphql-transport-ws', 'graphql-ws']);
        expect(graphqlOptionsSchema.parse({ protocol: 'graphql-ws' }).protocol).toBe('graphql-ws');
        expect(graphqlOptionsSchema.safeParse({ protocol: 'subscriptions' }).success).toBe(false);
    });
});

describe('graphqlOptionsSchema', () => {
    it('parses a full set of options', () => {
        expect(
            graphqlOptionsSchema.parse({
                ackTimeoutMs: 5_000,
                connectionParams: '{"token":"{{token}}"}',
                pingIntervalMs: 30_000,
                protocol: 'graphql-transport-ws',
                schema: 'orders',
            }),
        ).toEqual({
            ackTimeoutMs: 5_000,
            connectionParams: '{"token":"{{token}}"}',
            pingIntervalMs: 30_000,
            protocol: 'graphql-transport-ws',
            schema: 'orders',
        });
    });

    it('takes a file that names one field and leaves the rest to the defaults', () => {
        expect(graphqlOptionsSchema.parse({ pingIntervalMs: 1_000 })).toEqual({
            pingIntervalMs: 1_000,
        });
    });

    it('refuses a wait that is not a whole positive number of milliseconds', () => {
        expect(graphqlOptionsSchema.safeParse({ ackTimeoutMs: 0 }).success).toBe(false);
        expect(graphqlOptionsSchema.safeParse({ ackTimeoutMs: 1.5 }).success).toBe(false);
    });

    it('takes no ping interval below zero, and zero means none', () => {
        expect(graphqlOptionsSchema.parse({ pingIntervalMs: 0 }).pingIntervalMs).toBe(0);
        expect(graphqlOptionsSchema.safeParse({ pingIntervalMs: -1 }).success).toBe(false);
    });

    it('refuses a schema that is not the id of a saved one', () => {
        expect(graphqlOptionsSchema.safeParse({ schema: 'Not An Id' }).success).toBe(false);
    });
});

describe('a GraphQL connection on disk', () => {
    const base = { id: 'live', name: 'Live', headers: [], environmentId: null };

    it('keeps its options beside the transport, over ws or wss', () => {
        const parsed = parseConnection({
            ...base,
            transport: 'graphql',
            url: 'wss://example.com/graphql',
            graphql: { protocol: 'graphql-ws', ackTimeoutMs: 2_000 },
        });

        expect(parsed.graphql).toEqual({
            ackTimeoutMs: 2_000,
            protocol: 'graphql-ws',
        });
    });

    it('refuses an http url: the socket speaks ws or wss', () => {
        expect(() =>
            parseConnection({ ...base, transport: 'graphql', url: 'https://example.com/graphql' }),
        ).toThrow();
    });
});
