import type { ActivityRecord } from '@mandor/ipc';

import { liveOperationsStore, type LiveOperation } from './live-operations-store.js';

/** The frames with which the server is done with an operation: it finished, or it failed. */
const ENDING: ReadonlySet<string> = new Set(['complete', 'error']);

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
 * an id, and the frame that ends it takes it off the list. A frame of no live operation passes
 * as it came: the server may speak of one this window never started.
 */
export function trackOperationFrames(
    connectionId: string,
    records: readonly ActivityRecord[],
): ActivityRecord[] {
    return records.map((record) => {
        const operationId = record.graphql?.operationId;

        if (record.direction !== 'in' || operationId === undefined) {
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
