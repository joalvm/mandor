import type { GraphQLNamedType, GraphQLSchema } from 'graphql';

import { kindOf, type TypeKind } from './type-kind.js';

/** One type of the list of every type, with the kind the list badges it with. */
export type SchemaType = { name: string; kind: TypeKind };

/**
 * Every type of a schema but its roots, which the docs list apart, and the `__` types of
 * introspection, in the order the schema holds them: the «All Schema Types» of GraphiQL.
 */
export function schemaTypesOf(schema: GraphQLSchema): SchemaType[] {
    const roots = new Set<GraphQLNamedType | null | undefined>([
        schema.getQueryType(),
        schema.getMutationType(),
        schema.getSubscriptionType(),
    ]);

    return Object.values(schema.getTypeMap())
        .filter((type) => !roots.has(type) && !type.name.startsWith('__'))
        .map((type) => ({ name: type.name, kind: kindOf(type) }));
}
