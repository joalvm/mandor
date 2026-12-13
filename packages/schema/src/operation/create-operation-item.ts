import type { GraphqlBlock } from '../graphql/graphql-block.js';
import { parseWith } from '../format/parse-with.js';
import type { OperationItem } from './operation-item.js';
import { operationItemSchema } from './operation-item-schema.js';

export type CreateOperationItemInput = {
    name: string;
    graphql?: GraphqlBlock | undefined;
    description?: string | undefined;
};

/** Makes an operation with nothing but a name. The rest is what the person has not written yet. */
export function createOperationItem(input: CreateOperationItemInput): OperationItem {
    return parseWith(operationItemSchema, input);
}
