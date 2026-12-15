import type { ActivityRecord } from './ws-activity.js';

/** The GraphQL frames that end an operation: the server finished it or failed it. */
const ENDING: ReadonlySet<string> = new Set(['complete', 'error']);

/**
 * The operation a frame ends, if it ends one: the server completed or failed it, or the app wrote
 * that the socket dropped without an answer and gave the operation up. That last frame goes out,
 * since the app writes it, and says nothing to the server. Main and the window read it the same
 * way: main to name the ends it leaves behind with the front of a flood, the window to take each
 * ended operation off its list.
 */
export function operationEndOf(record: ActivityRecord): string | undefined {
    const message = record.graphql?.message;
    const ends = message === 'lost' || (record.direction === 'in' && ENDING.has(message ?? ''));

    return ends ? record.graphql?.operationId : undefined;
}
