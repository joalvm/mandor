import { graphqlSchemaCacheSchema } from '@mandor/schema';
import { buildSchema, introspectionFromSchema } from 'graphql';

/** A schema kept for a server, with the one type `Query`. */
export const GRAPHQL_CACHE = graphqlSchemaCacheSchema.parse({
    fetchedAt: '2026-09-01T10:00:00.000Z',
    introspection: introspectionFromSchema(buildSchema('type Query { a: Int }')),
});
