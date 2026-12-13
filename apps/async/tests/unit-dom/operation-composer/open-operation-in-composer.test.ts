import { collectionStore } from '@mandor/collections';
import { ROOT_GROUP_ID, success } from '@mandor/ipc';
import type { CollectionNode } from '@mandor/schema';
import { selectActiveTabId, shellStore } from '@mandor/shell';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { asyncBridge } from '../../../src/renderer/app/async-bridge.js';
import { composerEventsStore } from '../../../src/renderer/events/composer-events-store.js';
import { openOperationInComposer } from '../../../src/renderer/operation-composer/open-operation-in-composer.js';
import { operationComposerStore } from '../../../src/renderer/operation-composer/operation-composer-store.js';
import type { OutboundPort } from '../../../src/renderer/outbound/outbound-port.js';
import { registerOutboundPort } from '../../../src/renderer/outbound/outbound-registry.js';

vi.spyOn(asyncBridge.collections, 'readItem').mockResolvedValue(
    success({
        graphql: { query: 'subscription Tick { tick }', variables: '{}' },
        kind: 'operation',
        name: 'tick',
    }),
);

const RESOURCE = 'mandor://local/events/item/operation/tick';

const NODES: CollectionNode[] = [
    {
        children: [
            { itemKind: 'operation', kind: 'item', name: 'tick', path: 'operation/tick', tags: [] },
        ],
        kind: 'folder',
        name: 'operation',
        path: 'operation',
    },
];

function portWith(transports: Record<string, 'graphql' | 'websocket'>): OutboundPort {
    return {
        createTarget: () => Promise.resolve(null),
        send: () => Promise.resolve(),
        startOperation: () => Promise.resolve(true),
        subscribe: () => () => undefined,
        targets: () =>
            Object.entries(transports).map(([id, transport]) => ({
                environmentId: null,
                id,
                live: true,
                name: id,
                transport,
            })),
    };
}

function connectionTab(id: string): void {
    shellStore.getState().openTab(ROOT_GROUP_ID, {
        id,
        kind: 'connection',
        resource: `mandor://local/connection/${id}`,
    });
}

let release = (): void => undefined;

beforeEach(() => {
    shellStore.getState().reset();
    collectionStore.getState().setNodes(NODES);
    operationComposerStore.getState().reset();
    composerEventsStore.getState().reset();
    release = registerOutboundPort(portWith({ alpha: 'graphql', beta: 'websocket' }));
});

afterEach(() => {
    release();
});

describe('opening an operation in the composer', () => {
    it('lands the operation in the GraphQL connection in front', async () => {
        connectionTab('alpha');

        expect(openOperationInComposer(RESOURCE)).toBe(true);

        await vi.waitFor(() => {
            expect(operationComposerStore.getState().byConnection['alpha']).toBeDefined();
        });

        expect(operationComposerStore.getState().byConnection['alpha']).toEqual({
            dirty: false,
            graphql: { query: 'subscription Tick { tick }', variables: '{}' },
            name: 'tick',
            resource: RESOURCE,
        });
        expect(selectActiveTabId(shellStore.getState())).toBe('alpha');
    });

    it('takes the place of a raw event the connection held', async () => {
        connectionTab('alpha');
        composerEventsStore.getState().setPayload('alpha', 'hola');

        openOperationInComposer(RESOURCE);

        await vi.waitFor(() => {
            expect(operationComposerStore.getState().byConnection['alpha']).toBeDefined();
        });

        expect(composerEventsStore.getState().byConnection['alpha']).toBeUndefined();
    });

    it('says no with a connection of another transport in front, and lands nothing', () => {
        connectionTab('beta');

        expect(openOperationInComposer(RESOURCE)).toBe(false);
        expect(operationComposerStore.getState().byConnection).toEqual({});
    });

    it('says no when the GraphQL connection is not the one in front', () => {
        connectionTab('alpha');
        connectionTab('beta');

        expect(openOperationInComposer(RESOURCE)).toBe(false);
    });

    it('says no when no connection is open', () => {
        expect(openOperationInComposer(RESOURCE)).toBe(false);
        expect(operationComposerStore.getState().byConnection).toEqual({});
    });
});
