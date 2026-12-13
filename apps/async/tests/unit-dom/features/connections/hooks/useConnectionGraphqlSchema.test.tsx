import type { GraphqlSchemaAsk } from '@mandor/graphql-editor';
import { success } from '@mandor/ipc';
import { defaultSavedGraphqlSchemas, windowBridge } from '@mandor/ipc/testing';
import { parseConnection, type Connection } from '@mandor/schema';
import { shellStore } from '@mandor/shell';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { asyncBridge } from '../../../../../src/renderer/app/async-bridge.js';
import { useConnectionGraphqlSchema } from '../../../../../src/renderer/features/connections/hooks/useConnectionGraphqlSchema.js';
import { AppProviders } from '../../../support/app-providers.js';
import { flush } from '../../../support/flush.js';

function connectionOf(changes: Record<string, unknown> = {}): Connection {
    return parseConnection({
        environmentId: 'local',
        headers: [],
        id: 'feed',
        name: 'Feed',
        transport: 'graphql',
        url: 'wss://example.test/graphql',
        ...changes,
    });
}

const ASKED = {
    connectionId: 'feed',
    environmentId: 'local',
    url: 'wss://example.test/graphql',
    workspaceId: 'events',
};

/** What the server answered, when it did. */
function cacheOf(ask: GraphqlSchemaAsk): unknown {
    return ask.facts.source === 'introspection' ? ask.facts.cache : null;
}

beforeEach(() => {
    shellStore.getState().reset();
    shellStore.setState({ activeOriginId: 'demo', activeWorkspaceId: 'events' });
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    shellStore.getState().reset();
});

describe('the schema of the server of a GraphQL connection', () => {
    it('reads the one kept for the url and the environment when the connection is first looked at', async () => {
        const read = vi.spyOn(asyncBridge.ws, 'readGraphqlSchema');

        renderHook(() => useConnectionGraphqlSchema(connectionOf()), { wrapper: AppProviders });
        await flush();

        expect(read).toHaveBeenCalledWith(ASKED);
    });

    it('asks the server through the socket only when told to, with the same place', async () => {
        const read = vi.spyOn(asyncBridge.ws, 'readGraphqlSchema');
        const introspect = vi.spyOn(asyncBridge.ws, 'introspectGraphqlSchema').mockResolvedValue(
            success({
                key: 'd'.repeat(64),
                cache: { fetchedAt: '2026-12-12T10:00:00.000Z', introspection: { __schema: {} } },
            }),
        );
        const { result } = renderHook(() => useConnectionGraphqlSchema(connectionOf()), {
            wrapper: AppProviders,
        });

        await flush();
        expect(introspect).not.toHaveBeenCalled();

        act(() => {
            result.current.refresh();
        });
        await waitFor(() => {
            expect(cacheOf(result.current)).not.toBeNull();
        });

        expect(introspect).toHaveBeenCalledWith(ASKED);
        expect(read).toHaveBeenCalledOnce();
    });

    it('reads and asks nothing while the connection reads a schema saved in the workspace', async () => {
        const read = vi.spyOn(asyncBridge.ws, 'readGraphqlSchema');

        renderHook(
            () => useConnectionGraphqlSchema(connectionOf({ graphql: { schema: 'mine' } })),
            {
                wrapper: AppProviders,
            },
        );
        await flush();

        expect(read).not.toHaveBeenCalled();
    });

    it('answers with the schema of the workspace the connection chose, by name', async () => {
        Object.assign(
            windowBridge().savedGraphqlSchemas,
            defaultSavedGraphqlSchemas([
                { id: 'mine', name: 'Mine', sdl: 'type Query { mine: ID }' },
            ]),
        );

        const { result } = renderHook(
            () => useConnectionGraphqlSchema(connectionOf({ graphql: { schema: 'mine' } })),
            { wrapper: AppProviders },
        );

        await waitFor(() => {
            expect(result.current.facts).toMatchObject({
                saved: { name: 'Mine', sdl: 'type Query { mine: ID }' },
                source: 'saved',
            });
        });
    });

    it('has no place to read from while no workspace is open', async () => {
        shellStore.setState({ activeOriginId: null, activeWorkspaceId: null });

        const read = vi.spyOn(asyncBridge.ws, 'readGraphqlSchema');

        renderHook(() => useConnectionGraphqlSchema(connectionOf()), { wrapper: AppProviders });
        await flush();

        expect(read).not.toHaveBeenCalled();
    });
});
