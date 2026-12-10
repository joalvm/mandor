import { graphqlSchemaCacheSchema, type GraphqlSchemaCache } from '@mandor/schema';
import { buildSchema, introspectionFromSchema } from 'graphql';

/** A schema kept for a server, read from its SDL. */
export function graphqlCacheOf(sdl: string): GraphqlSchemaCache {
    return graphqlSchemaCacheSchema.parse({
        fetchedAt: '2026-09-01T10:00:00.000Z',
        introspection: introspectionFromSchema(buildSchema(sdl)),
    });
}

/** A schema kept for a server, with the one type `Query`. */
export const GRAPHQL_CACHE = graphqlCacheOf('type Query { a: Int }');

/** A schema with what the documentation draws: arguments, an interface, a union, enums and deprecations. */
const SAGA_SDL = `
"""A character of the saga."""
interface Character {
    id: ID!
    name: String
}

type Human implements Character {
    id: ID!
    name: String
    height(unit: Unit = METER): Float
}

type Droid implements Character {
    id: ID!
    name: String
    primaryFunction: String
}

enum Unit {
    METER
    FOOT
}

enum Episode {
    """The first one."""
    NEWHOPE
    EMPIRE
    JEDI @deprecated(reason: "Use EMPIRE.")
}

union SearchResult = Human | Droid

type Query {
    """The hero of an episode."""
    hero(episode: Episode, era: Int @deprecated(reason: "Use the episode.")): Character
    search(text: String!): [SearchResult!]!
    version: String @deprecated(reason: "Read the headers.")
}

type Mutation {
    rename(id: ID!, name: String!): Character
}
`;

/** The saga kept for a server. */
export const SAGA_CACHE = graphqlCacheOf(SAGA_SDL);
