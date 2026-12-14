import { scopeToOrigin } from '@mandor/shell';
import { createStore } from 'zustand';

/** An operation the window started and the server has not finished: a subscription, mostly. */
export type LiveOperation = {
    operationId: string;
    /** What the timeline calls it; none for an operation nobody named. */
    name: string | null;
    startedAt: number;
};

type State = {
    byConnection: Record<string, readonly LiveOperation[]>;
    begin: (connectionId: string, operation: LiveOperation) => void;
    /** Forgets every operation of a connection whose socket went away for good. */
    clear: (connectionId: string) => void;
    end: (connectionId: string, operationId: string) => void;
    reset: () => void;
};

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
                byConnection: Object.fromEntries(
                    Object.entries(state.byConnection).filter(([each]) => each !== connectionId),
                ),
            }));
        },
        end: (connectionId, operationId) => {
            set((state) => ({
                byConnection: {
                    ...state.byConnection,
                    [connectionId]: (state.byConnection[connectionId] ?? []).filter(
                        (each) => each.operationId !== operationId,
                    ),
                },
            }));
        },
        reset: () => {
            set({ byConnection: {} });
        },
    })),
);
