import { scopeToOrigin } from '@mandor/shell';
import { createStore } from 'zustand';

/** An operation the window started and the server has not finished: a subscription, mostly. */
export type LiveOperation = {
    operationId: string;
    /** What the timeline calls it; none for an operation nobody named. */
    name: string | null;
    startedAt: number;
};

/** What a connection remembers of the operations that ended: id and name, in the order they ended. */
type EndedOperations = ReadonlyMap<string, string | null>;

type State = {
    byConnection: Record<string, readonly LiveOperation[]>;
    /**
     * The last operations of each connection that ended, by id with the name they had. The server
     * can answer one in the same breath as its stop, and a frame of an operation nobody remembers
     * would come out anonymous. Only id and name stay: never a payload, never a frame.
     */
    recentlyEnded: Record<string, EndedOperations>;
    begin: (connectionId: string, operation: LiveOperation) => void;
    /** Forgets every operation of a connection whose socket went away for good. */
    clear: (connectionId: string) => void;
    end: (connectionId: string, operationId: string) => void;
    reset: () => void;
};

/** How many ended operations a connection remembers: the memory stays flat however long it lives. */
const RECENTLY_ENDED_LIMIT = 50;

/** The ended operations of a connection with one more, the oldest leaving once past the limit. */
function remembered(
    ended: EndedOperations | undefined,
    { name, operationId }: LiveOperation,
): EndedOperations {
    const next = new Map(ended);

    next.delete(operationId);
    next.set(operationId, name);

    for (const oldest of next.keys()) {
        if (next.size <= RECENTLY_ENDED_LIMIT) {
            break;
        }

        next.delete(oldest);
    }

    return next;
}

/** The record of a state without the connection given. */
function without<T>(entries: Record<string, T>, connectionId: string): Record<string, T> {
    return Object.fromEntries(Object.entries(entries).filter(([each]) => each !== connectionId));
}

/** Held as a module constant so a connection with none keeps the same reference between reads. */
export const NO_LIVE_OPERATIONS: readonly LiveOperation[] = [];

/**
 * The operations alive on each GraphQL connection, in the order they started. Main holds the real
 * ones and, after a reconnection, replays only the subscriptions; this is the window's list of
 * them, the one the activity shows with its way to stop each.
 */
export const liveOperationsStore = scopeToOrigin(
    createStore<State>()((set) => ({
        begin: (connectionId, operation) => {
            set((state) => ({
                byConnection: {
                    ...state.byConnection,
                    [connectionId]: [...(state.byConnection[connectionId] ?? []), operation],
                },
            }));
        },
        byConnection: {},
        clear: (connectionId) => {
            set((state) => ({
                byConnection: without(state.byConnection, connectionId),
                recentlyEnded: without(state.recentlyEnded, connectionId),
            }));
        },
        end: (connectionId, operationId) => {
            set((state) => {
                const alive = state.byConnection[connectionId] ?? [];
                const ended = alive.find((each) => each.operationId === operationId);

                return {
                    byConnection: {
                        ...state.byConnection,
                        [connectionId]: alive.filter((each) => each.operationId !== operationId),
                    },
                    // An operation this window never held has no name to remember.
                    recentlyEnded:
                        ended === undefined
                            ? state.recentlyEnded
                            : {
                                  ...state.recentlyEnded,
                                  [connectionId]: remembered(
                                      state.recentlyEnded[connectionId],
                                      ended,
                                  ),
                              },
                };
            });
        },
        recentlyEnded: {},
        reset: () => {
            set({ byConnection: {}, recentlyEnded: {} });
        },
    })),
);
