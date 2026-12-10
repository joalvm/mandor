import { buildSchema, type GraphQLSchema } from 'graphql';

/**
 * A small schema with one of everything the tree, the builder and the docs read: three roots, an
 * interface with two implementations, a union, enums, an input, defaults and deprecations.
 */
export const SAGA_SDL = `
"""The root of reads."""
type Query {
  "A hero of the saga."
  hero(episode: Episode = NEWHOPE): Character
  search(text: String!, first: Int, filter: SearchFilter): [SearchResult!]!
  droid(id: ID!): Droid
  stats(since: Date, ids: [ID!], exact: Boolean, ratio: Float): Stats
  version: String @deprecated(reason: "Ask the server")
}

type Mutation {
  rate(id: ID!, stars: Int!, note: String): Review
}

type Subscription {
  reviewed(episode: Episode): Review
}

"Who acts in the saga."
interface Character {
  id: ID!
  name: String!
  friends: [Character]
}

type Human implements Character {
  id: ID!
  name: String!
  friends: [Character]
  height(unit: Unit = METER): Float
}

type Droid implements Character {
  id: ID!
  name: String!
  friends: [Character]
  primaryFunction: String
}

type Starship {
  id: ID!
  name: String!
}

union SearchResult = Human | Droid | Starship

enum Episode {
  NEWHOPE
  "The empire strikes back."
  EMPIRE
  JEDI @deprecated(reason: "Old")
}

enum Unit {
  METER
  FOOT
}

input SearchFilter {
  kind: String
  flags: [Boolean!]
  old: Int @deprecated(reason: "Gone")
}

type Review {
  stars: Int!
  note: String
}

type Stats {
  count: Int
  ratio: Float
}

scalar Date
`;

export function sagaSchema(): GraphQLSchema {
    return buildSchema(SAGA_SDL);
}

/** A schema with reads only: a click on a mutation or a subscription has nowhere to go. */
export function readsOnlySchema(): GraphQLSchema {
    return buildSchema('type Query { ping: String }');
}
