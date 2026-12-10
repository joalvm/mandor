import type { CollectionItem } from '../collection/collection-item.js';
import { parseWith } from '../format/parse-with.js';
import { type SendableItem, sendableItemSchema } from './sendable-item.js';

/**
 * Reads the request an item of the collection sends, with the kind of its envelope: the body
 * never says how it leaves. An item of a kind that is not sent over HTTP is refused.
 */
export function parseSendableItem(item: CollectionItem): SendableItem {
    return parseWith(sendableItemSchema, { ...item.body, name: item.name, kind: item.kind });
}
