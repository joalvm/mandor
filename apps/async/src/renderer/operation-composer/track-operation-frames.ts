import type { ActivityRecord } from '@mandor/ipc';

import { liveOperationsStore, type LiveOperation } from './live-operations-store.js';

/**
 * The frames that end an operation: the server finished it or failed it, or the app wrote that
 * the socket dropped without an answer and the operation was given up.
 */
const ENDING: ReadonlySet<string> = new Set(['complete', 'error', 'lost']);

/**
 * The frames this follows: what the server said, and the one the app writes itself for the
 * operation it lost, which goes out the other way and says nothing to the server.
 */
function isFollowed(record: ActivityRecord): boolean {
    return record.direction === 'in' || record.graphql?.message === 'lost';
}

/** A frame is signed with its operation's name unless it already carries one or the operation has none. */
function signed(record: ActivityRecord, live: LiveOperation | undefined): ActivityRecord {
    if (live === undefined || live.name === null || record.origin !== undefined) {
        return record;
    }

    return { ...record, origin: live.name };
}

/**
 * Follows the frames a connection delivered against the operations alive on it. A frame that
 * answers an operation is named after it, so the timeline reads `Tick` on every `next` and not
 * an id, and the frame that ends it, or says it was lost, takes it off the list. A frame of no live operation passes
 * as it came: the server may speak of one this window never started.
 */
export function trackOperationFrames(
    connectionId: string,
    records: readonly ActivityRecord[],
): ActivityRecord[] {
    return records.map((record) => {
        const operationId = record.graphql?.operationId;

        if (!isFollowed(record) || operationId === undefined) {
            return record;
        }

        const live = liveOperationsStore
            .getState()
            .byConnection[connectionId]?.find((each) => each.operationId === operationId);

        if (ENDING.has(record.graphql?.message ?? '')) {
            liveOperationsStore.getState().end(connectionId, operationId);
        }

        return signed(record, live);
    });
}
