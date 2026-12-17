import { failure, type Err } from '@mandor/ipc';

/** Why an open in flight was stopped: the person closed it, or opened it again. */
export type OpeningEnd = 'closed' | 'replaced';

/** The refusal of an open that was stopped on its way: the person's choice, not a fault. */
export function cancelledOpen(): Err {
    return failure('ws-open-cancelled', 'The open was cancelled.');
}

/**
 * Makes a new open the one of the connection. The open it replaces is stopped wherever it waits,
 * so the controller is the identity of an open: no counter says which one is the latest.
 */
export function beginOpening(
    opening: Map<string, AbortController>,
    connectionId: string,
): AbortController {
    const controller = new AbortController();

    opening.get(connectionId)?.abort('replaced' satisfies OpeningEnd);
    opening.set(connectionId, controller);

    return controller;
}

/**
 * Whether no open of the connection began after this one. A close stops an open and leaves it in
 * the slot until the open itself ends, so a newer open is the only one that takes its place.
 */
export function isLatestOpening(
    opening: Map<string, AbortController>,
    connectionId: string,
    controller: AbortController,
): boolean {
    return opening.get(connectionId) === controller;
}

/** Lets an open go once the port has its socket or it ended; the entry of a newer open stays. */
export function endOpening(
    opening: Map<string, AbortController>,
    connectionId: string,
    controller: AbortController,
): void {
    if (opening.get(connectionId) === controller) {
        opening.delete(connectionId);
    }
}
