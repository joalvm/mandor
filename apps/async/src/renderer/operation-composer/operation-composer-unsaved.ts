import { operationComposerStore } from './operation-composer-store.js';

/**
 * Whether the composer of the connection holds an edit of an operation of the collection that no
 * save put back yet: what closing the tab would lose. Free text has no file behind it and nowhere
 * to be saved, so it goes with the tab.
 */
export function operationComposerUnsaved(connectionId: string): boolean {
    const operation = operationComposerStore.getState().byConnection[connectionId];

    return operation !== undefined && operation.dirty && operation.resource !== '';
}
