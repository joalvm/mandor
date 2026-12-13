import type { GraphqlBlock } from '../graphql/graphql-block.js';
import type { SendableBase } from './request-item.js';

/**
 * One GraphQL request of the collection of Sync: everything a request of HTTP has but the method,
 * the body and the schema of the body. It always leaves as a POST whose body is the operation.
 */
export type GraphqlRequestItem = SendableBase & {
    graphql: GraphqlBlock;
    /** Id of a schema saved in the workspace; without it, the schema comes from introspection. */
    schema?: string | undefined;
};
