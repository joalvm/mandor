import { createStore } from 'zustand/vanilla';

/** The method the notice is about: standard since 2026, and not yet known by many servers. */
const QUERY_METHOD = 'QUERY';

type QueryNoticeState = {
    /** Whether this window already told the person what QUERY is: once, then it stays quiet. */
    announced: boolean;
};

// store-scope: window — one notice per window session
export const queryNoticeStore = createStore<QueryNoticeState>()(() => ({ announced: false }));

/**
 * Whether choosing `chosen` where the request stood at `current` owes the person the notice about
 * QUERY, and, if it does, takes it: the window tells it once, the first time QUERY is picked. A
 * request that already is a QUERY, opened or imported, is not a choice, and no other method asks.
 * The mark lives in memory only: a window opened again tells it again.
 */
export function takesQueryNotice(current: string, chosen: string): boolean {
    if (chosen !== QUERY_METHOD || current === QUERY_METHOD) {
        return false;
    }

    if (queryNoticeStore.getState().announced) {
        return false;
    }

    queryNoticeStore.setState({ announced: true });

    return true;
}
