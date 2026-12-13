import type { OperationItem } from '@mandor/schema';
import { scopeToOrigin } from '@mandor/shell';
import { createStore, type StoreApi } from 'zustand/vanilla';

import { initialOperationsSlice, type OperationsSlice } from './operations.slice.js';

type OperationsActions = {
    beginRead: (resource: string) => void;
    finishRead: (resource: string, operation: OperationItem | null) => void;
    /** Lets go of an item once its last view is gone; a read still in flight finds nothing to fill. */
    forget: (resource: string) => void;
    reset: () => void;
    /** What the editor wrote, in front of the write: two views of the item agree at once. */
    setOperation: (resource: string, operation: OperationItem) => void;
};

type OperationsStore = OperationsActions & OperationsSlice;
export type OperationsStoreApi = StoreApi<OperationsStore>;

function actionsFor(set: OperationsStoreApi['setState']): OperationsActions {
    const actions: OperationsActions = {
        beginRead: (resource) => {
            set((state) => ({ reading: [...state.reading, resource] }));
        },
        /**
         * A read that brought nothing leaves the resource without an entry. The tab stays empty
         * and says so; what went wrong was already told as a toast by whoever asked.
         */
        finishRead: (resource, operation) => {
            set((state) => ({
                operations:
                    operation === null || !state.reading.includes(resource)
                        ? state.operations
                        : { ...state.operations, [resource]: operation },
                reading: state.reading.filter((each) => each !== resource),
            }));
        },
        forget: (resource) => {
            set((state) => ({
                operations: Object.fromEntries(
                    Object.entries(state.operations).filter(([each]) => each !== resource),
                ),
                reading: state.reading.filter((each) => each !== resource),
            }));
        },
        reset: () => {
            set({ ...initialOperationsSlice(), ...actions }, true);
        },
        setOperation: (resource, operation) => {
            set((state) => ({ operations: { ...state.operations, [resource]: operation } }));
        },
    };

    return actions;
}

function createOperationsStore(): OperationsStoreApi {
    return createStore<OperationsStore>()((set) => ({
        ...initialOperationsSlice(),
        ...actionsFor(set),
    }));
}

export const operationsStore = scopeToOrigin(createOperationsStore());
