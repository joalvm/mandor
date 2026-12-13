import type { OperationItem } from '@mandor/schema';

export type OperationsSlice = {
    /** What the disk said, filed under the resource so two views of one item share one answer. */
    operations: Record<string, OperationItem>;
    /** Resources with a read in flight. A second view asks nothing and waits for the first. */
    reading: string[];
};

export function initialOperationsSlice(): OperationsSlice {
    return { operations: {}, reading: [] };
}
