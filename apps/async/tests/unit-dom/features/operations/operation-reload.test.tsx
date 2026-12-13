import { itemPartsOf, itemResource } from '@mandor/collections';
import { success } from '@mandor/ipc';
import type { FakeBridge } from '@mandor/ipc/testing';
import { createOperationItem, formatResourceUri } from '@mandor/schema';
import { bridge } from '@mandor/shell';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { asyncBridge } from '../../../../src/renderer/app/async-bridge.js';
import { useOperation } from '../../../../src/renderer/features/operations/hooks/useOperation.js';
import {
    flushPendingOperationWrite,
    scheduleOperationWrite,
} from '../../../../src/renderer/features/operations/lib/pending-operation-write.js';
import { reloadOperation } from '../../../../src/renderer/features/operations/lib/reload-operation.js';
import { operationsStore } from '../../../../src/renderer/features/operations/operations-store.js';
import { AppProviders } from '../../support/app-providers.js';

const RESOURCE = itemResource('Local', 'local', 'tick');
const PARTS = itemPartsOf(RESOURCE);

const TYPED = createOperationItem({
    graphql: { query: '{ tecleado }', variables: '' },
    name: 'tick',
});

let calls: string[];

function onDisk(query: string): unknown {
    return success({ graphql: { query, variables: '' }, kind: 'operation', name: 'tick' });
}

beforeEach(() => {
    vi.restoreAllMocks();
    calls = [];
    operationsStore.getState().reset();
    vi.spyOn(asyncBridge.collections, 'writeItem').mockImplementation(() => {
        calls.push('write');

        return Promise.resolve(success({}));
    });
    vi.spyOn(asyncBridge.collections, 'readItem').mockImplementation(() => {
        calls.push('read');

        return Promise.resolve(onDisk('{ disco }') as never);
    });
});

afterEach(async () => {
    await flushPendingOperationWrite(RESOURCE);
});

describe('sending the typing of an operation that is still waiting', () => {
    it('does nothing when nothing was typed', async () => {
        await flushPendingOperationWrite(RESOURCE);

        expect(calls).toEqual([]);
    });

    it('writes it now and only once', async () => {
        scheduleOperationWrite(RESOURCE, TYPED, () => undefined);

        await flushPendingOperationWrite(RESOURCE);
        await flushPendingOperationWrite(RESOURCE);

        expect(calls).toEqual(['write']);
    });
});

describe('reading an operation again because its file changed on disk', () => {
    it('sends what was typed before it reads, so the read never erases the typing', async () => {
        scheduleOperationWrite(RESOURCE, TYPED, () => undefined);

        await reloadOperation(RESOURCE);

        expect(calls).toEqual(['write', 'read']);
        expect(operationsStore.getState().operations[RESOURCE]?.graphql.query).toBe('{ disco }');
    });

    it('keeps what the window shows when the file cannot be read', async () => {
        operationsStore.getState().setOperation(RESOURCE, TYPED);
        vi.mocked(asyncBridge.collections.readItem).mockResolvedValue({
            ok: false,
            error: { code: 'fs-read', message: 'gone' },
        });

        await reloadOperation(RESOURCE);

        expect(operationsStore.getState().operations[RESOURCE]).toEqual(TYPED);
    });

    it('keeps what the window shows when the file says something Mandor cannot read', async () => {
        operationsStore.getState().setOperation(RESOURCE, TYPED);
        vi.mocked(asyncBridge.collections.readItem).mockResolvedValue(
            success({ graphql: 5, kind: 'operation', name: 'tick' }),
        );

        await reloadOperation(RESOURCE);

        expect(operationsStore.getState().operations[RESOURCE]).toEqual(TYPED);
    });

    it('reads nothing for a resource that names no item', async () => {
        await reloadOperation(
            formatResourceUri({
                scope: 'workspace',
                repo: 'local',
                workspace: 'local',
                kind: 'doc',
                path: 'notas.md',
            }),
        );

        expect(calls).toEqual([]);
    });
});

describe('the operation a tab shows when its file changes under it', () => {
    function push(path: string): void {
        act(() => {
            (bridge as FakeBridge).emitRepoChanged({
                changes: [{ area: 'collections', workspaceId: PARTS?.workspaceId ?? '', path }],
            });
        });
    }

    async function opened(): Promise<void> {
        renderHook(() => useOperation(RESOURCE), { wrapper: AppProviders });
        await waitFor(() => {
            expect(operationsStore.getState().operations[RESOURCE]).toBeDefined();
        });
        calls.length = 0;
    }

    it('reads it again when its own file changed', async () => {
        await opened();

        push(PARTS?.path ?? '');

        await waitFor(() => {
            expect(calls).toEqual(['read']);
        });
    });

    it('leaves it alone when another item changed', async () => {
        await opened();

        push('otro');

        expect(calls).toEqual([]);
    });
});
