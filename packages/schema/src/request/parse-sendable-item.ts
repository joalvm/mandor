import type { CollectionItem } from '../collection/collection-item.js';
import { parseWith } from '../format/parse-with.js';
import { currentItemOf } from './legacy-graphql-body.js';
import { type SendableItem, sendableItemSchema } from './sendable-item.js';

/**
 * Reads the request an item of the collection sends, with the kind of its envelope: the body
 * never says how it leaves. An old request with a GraphQL body reads in its current form. An item
 * of a kind that is not sent over HTTP is refused.
 */
export function parseSendableItem(item: CollectionItem): SendableItem {
    const current = currentItemOf(item.kind, item.body);

    return parseWith(sendableItemSchema, {
        ...current.fields,
        name: item.name,
        kind: current.kind,
    });
}
