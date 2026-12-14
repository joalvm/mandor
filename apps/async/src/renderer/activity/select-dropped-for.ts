import type { ResourceUri } from '@mandor/schema';

import type { ActivityStore } from './activity-store.js';

/** How many entries the buffer of a resource let go of: none for a resource that lost nothing. */
export function selectDroppedFor(resource: ResourceUri): (state: ActivityStore) => number {
    return (state) => state.droppedCount[resource] ?? 0;
}
