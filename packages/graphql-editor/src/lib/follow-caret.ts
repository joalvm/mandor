import { operationAt } from '@mandor/graphql';
import type { GraphqlBlock } from '@mandor/schema';

import { withGraphqlQuery } from './with-graphql-query.js';

/**
 * The block once the caret moved, as in GraphiQL: the operation it went into becomes the one
 * that runs. Nowhere new, or where it already was, and the block comes back as it is.
 */
export function followCaret(block: GraphqlBlock, query: string, offset: number): GraphqlBlock {
    const name = operationAt(query, offset);

    if (name === undefined || name === block.operationName) {
        return block;
    }

    return { ...withGraphqlQuery(block, query), operationName: name };
}
