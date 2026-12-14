import type { ResourceUri } from '@mandor/schema';

import type { ActivityEntry } from './activity-entry.js';
import type { TimelineNarrowing } from './lib/timeline-narrowing.js';

/**
 * The timeline of each resource being looked at, indexed by the resource and never by the tab:
 * a tab moved between groups is the same resource, so what arrived through it stays. The
 * narrowing the head set lives beside it, under the same rule: it is view state of the resource.
 */
export type ActivitySlice = {
    /**
     * How many entries the buffer of each resource let go of, past its caps, since it was last
     * cleared, with the frames main left behind before a batch crossed: the list says it, so a
     * timeline that begins later than the connection did is never read as the whole of it. The
     * entries themselves are not kept.
     */
    droppedCount: Record<ResourceUri, number>;
    entries: Record<ResourceUri, ActivityEntry[]>;
    narrowings: Record<ResourceUri, TimelineNarrowing>;
};

export function initialActivitySlice(): ActivitySlice {
    return { droppedCount: {}, entries: {}, narrowings: {} };
}
