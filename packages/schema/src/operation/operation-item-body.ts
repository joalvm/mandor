import type { OperationItem } from './operation-item.js';

/**
 * The keys an operation writes beside the envelope of the collection. Both are named every time,
 * with nothing behind the one the operation does not have: that is what tells the writer the
 * field is gone. Leaving a key out would mean «do not touch it», the promise that keeps the keys
 * of the other app safe and would here keep a description somebody just erased.
 */
export function operationItemBody(operation: OperationItem): Record<string, unknown> {
    const { description, graphql } = operation;

    return { graphql, description };
}
