import { itemPartsOf } from '@mandor/collections';

import { asyncBridge } from '../../../app/async-bridge.js';
import { operationsStore } from '../operations-store.js';

import { operationOf } from './load-operation.js';
import { flushPendingOperationWrite } from './pending-operation-write.js';

/**
 * Reads one operation again because its file changed on disk without the window. What was typed
 * goes to main first, so the read never erases it. An item that cannot be read keeps what the
 * window already shows: the next change of the file will say more than a half-written one.
 */
export async function reloadOperation(resource: string): Promise<void> {
    const parts = itemPartsOf(resource);

    if (parts === null) {
        return;
    }

    await flushPendingOperationWrite(resource);

    const result = await asyncBridge.collections.readItem({
        path: parts.path,
        workspaceId: parts.workspaceId,
    });

    if (!result.ok) {
        return;
    }

    const operation = operationOf(result.value);

    if (operation !== null) {
        operationsStore.getState().setOperation(resource, operation);
    }
}
