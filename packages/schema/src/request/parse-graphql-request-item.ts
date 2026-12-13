import type { CollectionItem } from '../collection/collection-item.js';
import { FormatError } from '../format/format-error.js';
import { parseWith } from '../format/parse-with.js';
import { GRAPHQL_REQUEST_ITEM_KIND } from './graphql-request-item-kind.js';
import type { GraphqlRequestItem } from './graphql-request-item.js';
import { graphqlRequestItemSchema } from './graphql-request-item-schema.js';
import { currentItemOf } from './legacy-graphql-body.js';

/**
 * Reads the GraphQL request of an item, as the app reads it: an old request with a GraphQL body
 * reads in its current form, and an item that is not a GraphQL request is refused, so a request
 * of HTTP never reads as an operation nobody wrote.
 */
export function parseGraphqlRequestItem(item: CollectionItem): GraphqlRequestItem {
    const current = currentItemOf(item.kind, item.body);

    if (current.kind !== GRAPHQL_REQUEST_ITEM_KIND) {
        throw new FormatError(['kind']);
    }

    return parseWith(graphqlRequestItemSchema, { ...current.fields, name: item.name });
}
