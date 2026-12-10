import { z } from 'zod';

import { GRAPHQL_REQUEST_ITEM_KIND } from './graphql-request-item-kind.js';
import type { GraphqlRequestItem } from './graphql-request-item.js';
import { graphqlRequestItemFields } from './graphql-request-item-schema.js';
import { REQUEST_ITEM_KIND } from './request-item-kind.js';
import type { RequestItem } from './request-item.js';
import { requestItemFields, withExampleSchemas } from './request-item-schema.js';

/** An item of the collection that leaves over HTTP, with the kind its file carries. */
export type SendableItem =
    | ({ kind: typeof REQUEST_ITEM_KIND } & RequestItem)
    | ({ kind: typeof GRAPHQL_REQUEST_ITEM_KIND } & GraphqlRequestItem);

/** Reads a sendable item by its kind, as the file says it: nobody guesses it from the fields. */
export const sendableItemSchema = z.discriminatedUnion('kind', [
    requestItemFields.extend({ kind: z.literal(REQUEST_ITEM_KIND) }).transform(withExampleSchemas),
    graphqlRequestItemFields
        .extend({ kind: z.literal(GRAPHQL_REQUEST_ITEM_KIND) })
        .transform(withExampleSchemas),
]) satisfies z.ZodType<SendableItem>;
