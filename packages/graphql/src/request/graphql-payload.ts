import {
    graphqlOperationRequest,
    type GraphqlOperationInput,
} from './graphql-operation-request.js';

export type GraphqlPayloadInput = GraphqlOperationInput;

/**
 * The JSON a GraphQL server takes over HTTP. Throws a `GraphqlPayloadError` for what must not
 * leave the machine: a query that does not parse, a subscription (Async's work, not Sync's) or
 * variables that are not an object.
 */
export function graphqlPayload(input: GraphqlPayloadInput): string {
    return JSON.stringify(graphqlOperationRequest(input, { subscriptions: false }));
}
