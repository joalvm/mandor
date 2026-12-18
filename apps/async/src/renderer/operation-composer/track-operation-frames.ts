import { localEndOf, operationEndOf, type ActivityRecord } from '@mandor/ipc';

import type { FollowedRecord } from '../activity/activity-entry.js';
import { liveOperationsStore } from './live-operations-store.js';

/**
 * The frames this follows: what the server said, and the one the app writes itself for the
 * operation it lost, which goes out the other way and says nothing to the server.
 */
function isFollowed(record: ActivityRecord): boolean {
    return record.direction === 'in' || localEndOf(record) !== undefined;
}

/** What the window knows of the operation a frame belongs to: its name, and whether it already ended. */
type KnownOperation = { late: boolean; name: string | null };

/**
 * The operation a frame belongs to: one alive, or one that ended lately and still has its name. An
 * operation no list holds is unknown: the server may speak of one this window never started.
 */
function knownOperation(connectionId: string, operationId: string): KnownOperation | undefined {
    const { byConnection, recentlyEnded } = liveOperationsStore.getState();
    const live = byConnection[connectionId]?.find((each) => each.operationId === operationId);

    if (live !== undefined) {
        return { late: false, name: live.name };
    }

    const ended = recentlyEnded[connectionId]?.get(operationId);

    return ended === undefined ? undefined : { late: true, name: ended };
}

/**
 * A frame is signed with its operation's name unless it already carries one or the operation has
 * none, and it is marked late when the operation had ended: hiding it would hide what the server
 * did, and an unmarked one would read as if the operation still ran.
 */
function signed(record: FollowedRecord, known: KnownOperation | undefined): FollowedRecord {
    if (known === undefined) {
        return record;
    }

    const named =
        known.name === null || record.origin !== undefined
            ? record
            : { ...record, origin: known.name };

    return known.late ? { ...named, late: true } : named;
}

/**
 * Follows the frames a connection delivered against the operations alive on it. A frame that
 * answers an operation is named after it, so the timeline reads `Tick` on every `next` and not
 * an id, and the frame that ends it, or says it was lost, takes it off the list. A frame that
 * crosses its operation's end is still named, and marked late. A frame of no operation the window
 * knows passes as it came. The operations whose end main left behind with the front of a flood
 * end first: they ended before any frame that crossed.
 */
export function trackOperationFrames(
    connectionId: string,
    records: readonly ActivityRecord[],
    endedBehind: readonly string[] = [],
): FollowedRecord[] {
    for (const operationId of endedBehind) {
        liveOperationsStore.getState().end(connectionId, operationId);
    }

    return records.map((record) => {
        const operationId = record.graphql?.operationId;

        if (!isFollowed(record) || operationId === undefined) {
            return record;
        }

        const known = knownOperation(connectionId, operationId);

        if (operationEndOf(record) !== undefined) {
            liveOperationsStore.getState().end(connectionId, operationId);
        }

        return signed(record, known);
    });
}
