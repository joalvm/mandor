import { itemResource } from '@mandor/collections';
import { defaultSavedGraphqlSchemas, windowBridge } from '@mandor/ipc/testing';
import {
    GRAPHQL_REQUEST_ITEM_KIND,
    graphqlRequestItemSchema,
    type SendableOf,
} from '@mandor/schema';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { syncBridge } from '../../../../src/renderer/app/sync-bridge.js';
import { useGraphqlItemSchema } from '../../../../src/renderer/features/requests/hooks/useGraphqlItemSchema.js';

const RESOURCE = itemResource('Local', 'local', 'pedidos');

function request(schema?: string): SendableOf<'graphql'> {
    return {
        ...graphqlRequestItemSchema.parse({
            name: 'pedidos',
            url: 'http://localhost/graphql',
            ...(schema === undefined ? {} : { schema }),
        }),
        kind: GRAPHQL_REQUEST_ITEM_KIND,
    };
}

afterEach(() => {
    cleanup();
});

describe('the schema a GraphQL request reads', () => {
    it('is the one its server answered while no schema of the workspace is chosen', async () => {
        const read = vi.spyOn(syncBridge.graphql, 'readSchema');
        const { result } = renderHook(() => useGraphqlItemSchema(RESOURCE, request()));

        // The kept schema is read once the request is on screen; its answer is the terminal state.
        await waitFor(() => {
            expect(result.current.facts.version).not.toBe('none');
        });
        expect(result.current.facts.source).toBe('introspection');
        expect(read).toHaveBeenCalledWith(expect.objectContaining({ itemPath: 'pedidos' }));
    });

    it('is the schema of the workspace once one is chosen, and the server is not asked', async () => {
        const read = vi.spyOn(syncBridge.graphql, 'readSchema');

        Object.assign(
            windowBridge().savedGraphqlSchemas,
            defaultSavedGraphqlSchemas([
                { id: 'orders', name: 'Orders', sdl: 'type Query { order: ID }' },
            ]),
        );

        const { result } = renderHook(() => useGraphqlItemSchema(RESOURCE, request('orders')));

        await waitFor(() => {
            expect(result.current.facts).toMatchObject({
                saved: { name: 'Orders' },
                source: 'saved',
            });
        });
        expect(read).not.toHaveBeenCalled();
    });
});
