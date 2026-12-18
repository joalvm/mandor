import type { RequestLine } from '@mandor/schema';
import { useStore } from 'zustand';

import { sameJsonPairs, shownPairsOf } from '../components/key-value-json/key-value-json-pairs.js';
import { keyValueDraftsStore } from '../key-value-drafts-store.js';

/**
 * Whether the JSON text of a table is waiting for a word it cannot read: a dot for the tab of the
 * section, because the rows held are not what the text says. Once the rows are not the ones the
 * text was written over, somebody else changed them and the text no longer holds anything back.
 */
export function useJsonDraftUnread(
    resource: string,
    table: string,
    lines: readonly RequestLine[],
): boolean {
    const draft = useStore(keyValueDraftsStore, (state) => state.drafts[resource]?.[table]);

    return draft !== undefined && draft.unread && sameJsonPairs(draft.pairs, shownPairsOf(lines));
}
