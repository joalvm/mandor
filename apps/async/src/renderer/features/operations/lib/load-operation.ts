import { itemPartsOf } from '@mandor/collections';
import type { ErrorCode } from '@mandor/ipc';
import { parseCollectionItem, parseOperationItem, type OperationItem } from '@mandor/schema';

import { asyncBridge } from '../../../app/async-bridge.js';
import { operationsStore } from '../operations-store.js';

/** A body Mandor cannot read is a file fault, not a crash: the tab says so and stays open. */
export function operationOf(fields: unknown): OperationItem | null {
    try {
        return parseOperationItem(parseCollectionItem(fields));
    } catch {
        return null;
    }
}

/**
 * Brings one operation off disk, once. The guard is taken before the first await, so the second
 * view of the same item finds the read already in flight and waits for the answer of the first.
 */
export async function loadOperation(resource: string): Promise<ErrorCode | null> {
    const parts = itemPartsOf(resource);
    const state = operationsStore.getState();

    if (parts === null || state.operations[resource] !== undefined) {
        return null;
    }

    if (state.reading.includes(resource)) {
        return null;
    }

    state.beginRead(resource);

    const result = await asyncBridge.collections.readItem({
        path: parts.path,
        workspaceId: parts.workspaceId,
    });

    if (!result.ok) {
        operationsStore.getState().finishRead(resource, null);

        return result.error.code;
    }

    const operation = operationOf(result.value);

    operationsStore.getState().finishRead(resource, operation);

    return operation === null ? 'fs-read' : null;
}
