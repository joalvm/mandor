/** How many times the window changed the schemas of a workspace since it opened. */
let revision = 0;

const listeners = new Set<() => void>();

/**
 * Says that the window imported, replaced, renamed or deleted a schema of a workspace: every
 * request that reads one reads it again, in this tab and in the others.
 */
export function bumpSavedSchemas(): void {
    revision += 1;

    for (const listener of listeners) {
        listener();
    }
}

/** The revision a read was made at: a later one means what was read may be stale. */
export function savedSchemasRevision(): number {
    return revision;
}

/** Hears every change the window makes to the schemas, until the returned call drops it. */
export function subscribeSavedSchemas(listener: () => void): () => void {
    listeners.add(listener);

    return () => {
        listeners.delete(listener);
    };
}
