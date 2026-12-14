import { GRAPHQL_REQUEST_ITEM_KIND, type GraphqlBlock, type SendableItem } from '@mandor/schema';

/** The operation a request carries: only a GraphQL request has one, and HTTP has nothing to run. */
export function graphqlBlockOf(request: SendableItem): GraphqlBlock | undefined {
    if (request.kind !== GRAPHQL_REQUEST_ITEM_KIND) {
        return undefined;
    }

    return request.graphql;
}
