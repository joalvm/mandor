import { runOperationName } from '@mandor/graphql';
import type { GraphqlBlock } from '@mandor/schema';

import { outboundPort } from '../outbound/outbound-registry.js';
import { liveOperationsStore } from './live-operations-store.js';

type OperationToSend = {
    block: GraphqlBlock;
    /** The path of the item in the collection, or none for what was typed in the composer. */
    itemPath: string | null;
    /** The name of the item it came from, or none. */
    name: string | null;
};

/**
 * Starts an operation on a connection and keeps it on the list of the live ones: the server
 * answers as many times as the operation lives, so the window has to know which are still
 * running to offer stopping them. It goes on the list before the server can answer, so even
 * its first frame is named after it — by the item of the collection, or else by the operation the
 * document runs; a refusal takes it back off. Says whether it started: the
 * refusal itself is already told on the connection. Without a port nothing leaves, and nothing
 * breaks.
 */
export async function sendOperation(
    targetId: string,
    { block, itemPath, name }: OperationToSend,
): Promise<boolean> {
    const port = outboundPort();

    if (port === null) {
        return false;
    }

    // A fresh id on every send: the server knows an operation by it, and two sends of the same
    // item are two operations.
    const operationId = crypto.randomUUID();
    const label = name ?? runOperationName(block.query, block.operationName) ?? null;

    liveOperationsStore
        .getState()
        .begin(targetId, { name: label, operationId, startedAt: Date.now() });

    const started = await port.startOperation(targetId, {
        block,
        itemPath,
        operationId,
        origin: label,
    });

    if (!started) {
        liveOperationsStore.getState().end(targetId, operationId);
    }

    return started;
}
