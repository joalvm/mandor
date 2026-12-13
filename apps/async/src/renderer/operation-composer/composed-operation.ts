import { operationComposerStore } from './operation-composer-store.js';

/**
 * The operation of the collection the composer of a connection holds, which is what the lateral
 * follows while the tab of the connection is in front: the tab is the connection, and the
 * operation open in it has no tab of its own. Free text has no file behind it, so it names none.
 */
export function composedOperation(connectionId: string): string | null {
    const resource = operationComposerStore.getState().byConnection[connectionId]?.resource ?? '';

    return resource === '' ? null : resource;
}

/** Says when a composer took, moved or let go of what it holds, so the lateral asks again. */
export function subscribeComposedOperations(onChange: () => void): () => void {
    return operationComposerStore.subscribe(onChange);
}
