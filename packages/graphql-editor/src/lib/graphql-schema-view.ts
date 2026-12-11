import { schemaFromText, schemaOf } from '@mandor/graphql';
import type { ErrorCode } from '@mandor/ipc';
import type { GraphqlSchemaCache, SavedGraphqlSchema } from '@mandor/schema';
import type { GraphQLSchema } from 'graphql';

import { memoSchema } from './schema-memo.js';

/** `none`: nothing kept. `loading`: the server is being asked. `failed`: the last ask gave none. */
export type GraphqlSchemaState = 'failed' | 'loading' | 'none' | 'ready';

/** What every source says the same way: an ask in flight, why the last gave none, which version. */
type FactsOfAnySource = {
    error: ErrorCode | null;
    loading: boolean;
    /**
     * The same text for the same source at the same version, whichever tab reads it: the schema
     * is built once for it and shared.
     */
    version: string;
};

/**
 * What a schema kept and an ask in flight come to, before they are given to the editor: the one
 * the server answered when it was asked, or one of the workspace the request reads instead.
 */
export type GraphqlSchemaFacts =
    | (FactsOfAnySource & { source: 'introspection'; cache: GraphqlSchemaCache | null })
    | (FactsOfAnySource & {
          source: 'saved';
          saved: Pick<SavedGraphqlSchema, 'name' | 'sdl'> | null;
      });

/** Where the schema an editor checks against comes from. */
type GraphqlSchemaSource = GraphqlSchemaFacts['source'];

type FactsOf<S extends GraphqlSchemaSource> = GraphqlSchemaFacts & { source: S };

/**
 * What an app hands the editor of the schema of the server it asks, still as data: how the schema
 * is asked for is of each app, and the GraphQL library loads only with the editor.
 */
export type GraphqlSchemaAsk = {
    /** The same object until something is learned: the editor builds once per change. */
    facts: GraphqlSchemaFacts;
    /** Asks for the schema again, the way the app asks for it. */
    refresh: () => void;
};

/** What the editor is told of the schema: built, with the state it is in. */
export type GraphqlSchemaView = {
    error: ErrorCode | null;
    fetchedAt: string | null;
    /** The name of the schema of the workspace read; `null` for the one the server answered. */
    name: string | null;
    /** Kept while a later ask fails: an old schema still suggests better than none. */
    schema: GraphQLSchema | null;
    source: GraphqlSchemaSource;
    state: GraphqlSchemaState;
};

/** What each source keeps, built, with the code of a kept one that builds no schema. */
type SourceRead<S extends GraphqlSchemaSource> = {
    build: (facts: FactsOf<S>) => GraphQLSchema | null;
    kept: (facts: FactsOf<S>) => boolean;
    unbuilt: ErrorCode;
};

const SOURCE_READS: { [S in GraphqlSchemaSource]: SourceRead<S> } = {
    introspection: {
        build: ({ cache }) => {
            const built = cache === null ? null : schemaOf(cache.introspection);

            return built?.ok === true ? built.schema : null;
        },
        kept: ({ cache }) => cache !== null,
        unbuilt: 'graphql-introspection',
    },
    saved: {
        build: ({ saved }) => {
            const built = saved === null ? null : schemaFromText(saved.sdl);

            return built?.ok === true ? built.schema : null;
        },
        kept: ({ saved }) => saved !== null,
        unbuilt: 'graphql-schema-invalid',
    },
};

function readOf<S extends GraphqlSchemaSource>(facts: FactsOf<S>): SourceRead<S> {
    return SOURCE_READS[facts.source];
}

function stateOf(facts: GraphqlSchemaFacts, failed: boolean, ready: boolean): GraphqlSchemaState {
    if (facts.loading) {
        return 'loading';
    }

    if (failed) {
        return 'failed';
    }

    return ready ? 'ready' : 'none';
}

/** The facts that only one source has: when the server answered, or the name of the one read. */
function placeOf(facts: GraphqlSchemaFacts): Pick<GraphqlSchemaView, 'fetchedAt' | 'name'> {
    if (facts.source === 'saved') {
        return { fetchedAt: null, name: facts.saved?.name ?? null };
    }

    return { fetchedAt: facts.cache?.fetchedAt ?? null, name: null };
}

/**
 * What the editor is told of the schema. A kept schema the app cannot build is a failure of its
 * own, and a failed ask leaves the schema that was kept where it was: an old schema still
 * suggests better than none. A schema is built once per version, whichever tab reads it.
 */
export function graphqlSchemaViewOf(facts: GraphqlSchemaFacts): GraphqlSchemaView {
    const read = readOf(facts);
    const kept = read.kept(facts);
    const schema = kept ? memoSchema(facts.version, () => read.build(facts)) : null;
    const unbuilt = kept && schema === null ? read.unbuilt : null;
    const error = facts.error ?? unbuilt;

    return {
        error,
        ...placeOf(facts),
        schema,
        source: facts.source,
        state: stateOf(facts, error !== null, schema !== null),
    };
}
