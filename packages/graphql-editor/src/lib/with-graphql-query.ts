import { operationsOf } from '@mandor/graphql';
import type { GraphqlBlock } from '@mandor/schema';

/** The block the query leaves behind: a name that no longer exists in the document goes too. */
export function withGraphqlQuery(block: GraphqlBlock, query: string): GraphqlBlock {
    const parsed = operationsOf(query);
    const stale =
        block.operationName !== undefined &&
        parsed.ok &&
        !parsed.operations.some(({ name }) => name === block.operationName);

    if (!stale) {
        return { ...block, query };
    }

    return { query, variables: block.variables };
}
