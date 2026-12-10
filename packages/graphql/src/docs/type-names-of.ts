import type { GraphQLSchema } from 'graphql';

/** The names of the types a schema defines, in order, without the `__` types of introspection. */
export function typeNamesOf(schema: GraphQLSchema): string[] {
    return Object.keys(schema.getTypeMap())
        .filter((name) => !name.startsWith('__'))
        .sort((one, other) => one.localeCompare(other));
}
