import type { ActivityEntry } from '../activity-entry.js';
import { frameOf } from './frame-of.js';

/** An operation the timeline holds frames of: the id its frames carry and the name it was sent under. */
export type TimelineOperation = {
    /** None for an operation nobody named. */
    name: string | null;
    operationId: string;
};

/**
 * The operations the timeline speaks of, each once, in the order its first frame arrived. The name
 * is the first one any of its frames carries: the frame that starts an operation is signed with
 * it, the ones that answer are named after it only while the window still knows it.
 */
export function operationsIn(entries: readonly ActivityEntry[]): TimelineOperation[] {
    const found = new Map<string, TimelineOperation>();

    for (const entry of entries) {
        const frame = frameOf(entry);
        const operationId = frame?.graphql?.operationId;

        if (frame === undefined || operationId === undefined) {
            continue;
        }

        const held = found.get(operationId);

        if (held === undefined || (held.name === null && frame.origin !== undefined)) {
            found.set(operationId, { name: frame.origin ?? null, operationId });
        }
    }

    return [...found.values()];
}
