import {
    createRequestItem,
    parseRequestItem,
    REQUEST_ITEM_KIND,
    type CollectionItem,
    type SendableOf,
} from '@mandor/schema';

/**
 * A request of HTTP as the window holds it: the item the schema builds, with the kind its file
 * carries, so it stands where any sendable item does.
 */
export function httpItem(input: Parameters<typeof createRequestItem>[0]): SendableOf<'request'> {
    return { ...createRequestItem(input), kind: REQUEST_ITEM_KIND };
}

/** The same, read from an item of the collection as the store hands it over. */
export function httpItemFrom(item: CollectionItem): SendableOf<'request'> {
    return { ...parseRequestItem(item), kind: REQUEST_ITEM_KIND };
}
