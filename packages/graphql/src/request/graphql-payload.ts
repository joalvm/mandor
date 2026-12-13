import {
    graphqlOperationRequest,
    type GraphqlOperationInput,
} from './graphql-operation-request.js';

export type GraphqlPayloadInput = GraphqlOperationInput;

/**
 * The JSON a GraphQL server takes over HTTP. Throws a `GraphqlPayloadError` for a subscription,
 * which is Async's work and not Sync's; anything else goes as written, and the server answers
 * what is wrong with it.
 */
export function graphqlPayload(input: GraphqlPayloadInput): string {
    return JSON.stringify(
        graphqlOperationRequest(input, { subscriptions: false, asWritten: true }),
    );
}
