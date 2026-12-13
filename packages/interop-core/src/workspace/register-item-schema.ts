import type { CollectionItem } from '@mandor/schema';

import type { InteropPayloadSchema } from '../ir/interop-document.js';

/** The schema the item embeds is registered under the name its message answers to. */
export function registerItemSchema(
    item: CollectionItem,
    schemas: Record<string, InteropPayloadSchema>,
): void {
    const schema = item.body['schema'];
    const name =
        typeof item.body['messageName'] === 'string' ? item.body['messageName'] : item.name;

    if (typeof schema !== 'string' || schema === '') {
        return;
    }

    schemas[name] = { text: schema, extras: {} };
}
