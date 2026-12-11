import type { GraphqlSchemaAsk } from '@mandor/graphql-editor';

/** What an editor whose server has never been asked is handed. */
export const NO_GRAPHQL_SCHEMA: GraphqlSchemaAsk = {
    facts: { cache: null, error: null, loading: false, source: 'introspection', version: 'none' },
    refresh: () => undefined,
};
