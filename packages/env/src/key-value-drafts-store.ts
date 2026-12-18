import type { RequestLine } from '@mandor/schema';
import { scopeToOrigin, shellStore } from '@mandor/shell';
import type { JsonPair } from '@mandor/validate';
import { createStore } from 'zustand/vanilla';

/**
 * The text a table of pairs holds in its JSON view, and what it was written over. The rows are the
 * truth; this is the way they were said last, which is not the same text as the one the rows give
 * on their own: a text with comments, a half written text and a layout of the person's own.
 */
export type KeyValueDraft = {
    /** The rows the text left out while it stood, to bring back if it says them again. */
    gone: readonly RequestLine[];
    /** Whether any row of the text sits inside an object: what the style of nesting is offered for. */
    nested: boolean;
    /** The rows the text said, or those the table held when it could not be read. */
    pairs: readonly JsonPair[];
    text: string;
    /** Whether the text could not be read at the last edit, so the rows are those of an earlier one. */
    unread: boolean;
};

type KeyValueDrafts = {
    /** The texts, by resource and then by table: two tables of one request do not share one. */
    drafts: Record<string, Record<string, KeyValueDraft>>;
    keep: (resource: string, table: string, draft: KeyValueDraft) => void;
    release: (resources: readonly string[]) => void;
};

export const keyValueDraftsStore = scopeToOrigin(
    createStore<KeyValueDrafts>()((set) => ({
        drafts: {},
        keep: (resource, table, draft) => {
            set((state) => ({
                drafts: {
                    ...state.drafts,
                    [resource]: { ...state.drafts[resource], [table]: draft },
                },
            }));
        },
        release: (resources) => {
            set((state) => ({
                drafts: Object.fromEntries(
                    Object.entries(state.drafts).filter(
                        ([resource]) => !resources.includes(resource),
                    ),
                ),
            }));
        },
    })),
);

// A text lives as long as the resource is open in the window: closing its last tab lets it go,
// and the other changes of the window leave it alone, since a view and a section come and go.
shellStore.subscribe((state, before) => {
    const closed = Object.keys(before.resources).filter(
        (resource) => state.resources[resource] === undefined,
    );

    if (closed.length > 0) {
        keyValueDraftsStore.getState().release(closed);
    }
});
