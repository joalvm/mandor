import { itemResource } from '@mandor/collections';
import {
    createSendableItem,
    DEFAULT_REQUEST_SETTINGS,
    graphqlSchemaCacheSchema,
    type SendableItem,
    type SendableOf,
} from '@mandor/schema';
import { buildSchema, introspectionFromSchema } from 'graphql';

/** The item the hook of the schema is mounted for. */
export const GRAPHQL_RESOURCE = itemResource('Local', 'alpha', 'orders/list');

/** A graphql request pointing at a local server. */
function graphqlRequest(): SendableOf<'graphql'> {
    const item = createSendableItem({ kind: 'graphql', name: 'list' });

    if (item.kind !== 'graphql') {
        throw new Error('A graphql item was asked for and the schema made another');
    }

    return { ...item, graphql: { query: '{ a }', variables: '' }, url: 'http://localhost/graphql' };
}

export const GRAPHQL_REQUEST: SendableOf<'graphql'> = graphqlRequest();

/** That request as it reaches main: with the defaults of the app under what it kept. */
export const GRAPHQL_REQUEST_SENT: SendableItem = {
    ...GRAPHQL_REQUEST,
    settings: DEFAULT_REQUEST_SETTINGS,
};

/** The schema kept for that server, with the one type `Query`. */
export const GRAPHQL_CACHE = graphqlSchemaCacheSchema.parse({
    fetchedAt: '2026-09-01T10:00:00.000Z',
    introspection: introspectionFromSchema(buildSchema('type Query { a: Int }')),
});

/** The schema kept for the server of the request, with the key main keeps it under. */
export const GRAPHQL_KEPT = { key: 'c'.repeat(64), cache: GRAPHQL_CACHE };
