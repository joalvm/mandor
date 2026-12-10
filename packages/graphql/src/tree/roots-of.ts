import type { GraphQLSchema } from 'graphql';

import type { OperationKind } from './field-path.js';

/** One root of a schema: what its operations do and the type they start from. */
export type OperationRoot = { operation: OperationKind; typeName: string };

const OPERATION_KINDS: readonly OperationKind[] = ['query', 'mutation', 'subscription'];

/** The roots a schema has, reads first: a schema without mutations lists none. */
export function rootsOf(schema: GraphQLSchema): OperationRoot[] {
    return OPERATION_KINDS.flatMap((operation) => {
        const root = schema.getRootType(operation) ?? undefined;

        return root === undefined ? [] : [{ operation, typeName: root.name }];
    });
}
