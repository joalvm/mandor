import { z } from 'zod';

import { entityNameSchema } from '../fields/entity-name-schema.js';
import { graphqlBlockSchema } from '../graphql/graphql-block.js';
import type { OperationItem } from './operation-item.js';

/** The operation as one flat record, envelope name included, like a request of GraphQL. */
export const operationItemSchema = z.object({
    name: entityNameSchema,
    graphql: graphqlBlockSchema.default({ query: '', variables: '' }),
    description: z.string().optional(),
}) satisfies z.ZodType<OperationItem>;
