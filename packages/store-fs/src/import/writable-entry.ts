import type { ImportPlanEntry, ImportResource } from '@mandor/interop-core';

/** An entry the plan can write: it carries what it writes, and the origin that signs it. */
export type WritableEntry = ImportPlanEntry & { resource: ImportResource };

/**
 * Whether the entry carries what it would write. A removal carries nothing and deletes; a conflict
 * carries nothing either, because the route is held by someone else and writing would take it.
 */
export function isWritable(entry: ImportPlanEntry): entry is WritableEntry {
    return entry.resource !== null;
}
