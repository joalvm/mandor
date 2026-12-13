import type { CollectionItem } from '../collection/collection-item.js';
import { parseWith } from '../format/parse-with.js';
import type { OperationItem } from './operation-item.js';
import { operationItemSchema } from './operation-item-schema.js';

/**
 * Reads the operation inside one item of the collection. The tree carried the envelope and never
 * looked at the body; this is where the body becomes an operation, and only in the app that has one.
 */
export function parseOperationItem(item: CollectionItem): OperationItem {
    return parseWith(operationItemSchema, { ...item.body, name: item.name });
}
