import type { ErrorCode } from '@mandor/ipc';

import { composedEvent, subscribeComposedEvents } from '../../../events/composed-event.js';
import { composerUnsaved } from '../../../events/composer-unsaved.js';
import { saveEventInComposer } from '../../../events/save-event-in-composer.js';
import {
    composedOperation,
    subscribeComposedOperations,
} from '../../../operation-composer/composed-operation.js';
import { operationComposerUnsaved } from '../../../operation-composer/operation-composer-unsaved.js';
import { saveOperationInComposer } from '../../../operation-composer/save-operation-in-composer.js';

/**
 * The item of the collection a connection has open inside: the raw event when it holds one, which
 * is what its panel shows, or else the operation. The lateral marks it while the tab is in front.
 */
export function composedItem(connectionId: string): string | null {
    return composedEvent(connectionId) ?? composedOperation(connectionId);
}

/** Says when either composer took, moved or let go of what it holds. */
export function subscribeComposedItems(onChange: () => void): () => void {
    const stops = [subscribeComposedEvents(onChange), subscribeComposedOperations(onChange)];

    return () => {
        for (const stop of stops) {
            stop();
        }
    };
}

/** Whether either composer holds an edit that no save put back yet: what closing would lose. */
export function composerHoldsUnsaved(connectionId: string): boolean {
    return composerUnsaved(connectionId) || operationComposerUnsaved(connectionId);
}

/** Saves what each composer holds into the file it came from; answers the first refusal. */
export async function saveComposed(connectionId: string): Promise<ErrorCode | null> {
    return (
        (await saveEventInComposer(connectionId)) ?? (await saveOperationInComposer(connectionId))
    );
}
