import { describe, expect, it } from 'vitest';

import { graphqlSchemaViewOf, type GraphqlSchemaFacts } from '../../src/lib/graphql-schema-view.js';
import { answeredFacts, NO_FACTS } from '../support/draw-graphql-editor.js';
import { GRAPHQL_CACHE } from '../support/graphql-cache.js';

/** A schema of the workspace, read once, at a version of its own. */
function savedFacts(sdl: string, version: string): GraphqlSchemaFacts & { source: 'saved' } {
    return {
        error: null,
        loading: false,
        saved: { name: 'Tienda', sdl },
        source: 'saved',
        version,
    };
}

describe('what the editor is told of a schema', () => {
    it('is none with nothing kept and nothing asked', () => {
        expect(graphqlSchemaViewOf(NO_FACTS)).toEqual({
            error: null,
            fetchedAt: null,
            name: null,
            schema: null,
            source: 'introspection',
            state: 'none',
        });
    });

    it('is ready with a schema kept, carrying when it came', () => {
        const view = graphqlSchemaViewOf(answeredFacts(GRAPHQL_CACHE));

        expect(view.state).toBe('ready');
        expect(view.fetchedAt).toBe(GRAPHQL_CACHE.fetchedAt);
        expect(view.schema).not.toBeNull();
    });

    it('is loading while the server is asked, over whatever else is known', () => {
        const view = graphqlSchemaViewOf({
            ...answeredFacts(GRAPHQL_CACHE),
            error: 'request-timeout',
            loading: true,
        });

        expect(view.state).toBe('loading');
    });

    it('is failed after an ask that failed, and keeps the schema that was kept', () => {
        const view = graphqlSchemaViewOf({
            ...answeredFacts(GRAPHQL_CACHE),
            error: 'request-timeout',
        });

        expect(view).toMatchObject({ error: 'request-timeout', state: 'failed' });
        expect(view.schema).not.toBeNull();
    });

    it('is failed with a kept schema the app cannot build', () => {
        const view = graphqlSchemaViewOf(
            answeredFacts({ fetchedAt: GRAPHQL_CACHE.fetchedAt, introspection: { __schema: {} } }),
        );

        expect(view).toMatchObject({
            error: 'graphql-introspection',
            schema: null,
            state: 'failed',
        });
    });

    it('builds the schema of the workspace from its SDL, by name and with no time of an answer', () => {
        const view = graphqlSchemaViewOf(savedFacts('type Query { pedidos: Int }', 'view:saved'));

        expect(view).toMatchObject({
            fetchedAt: null,
            name: 'Tienda',
            source: 'saved',
            state: 'ready',
        });
        expect(view.schema?.getQueryType()?.getFields()).toHaveProperty('pedidos');
    });

    it('says a schema of the workspace whose SDL builds nothing is not valid', () => {
        expect(graphqlSchemaViewOf(savedFacts('type {', 'view:broken'))).toMatchObject({
            error: 'graphql-schema-invalid',
            schema: null,
            state: 'failed',
        });
    });

    it('says a schema of the workspace that is gone with the code the app gave', () => {
        const gone: GraphqlSchemaFacts = {
            ...savedFacts('', 'view:gone'),
            error: 'graphql-schema-missing',
            saved: null,
        };

        expect(graphqlSchemaViewOf(gone)).toMatchObject({
            error: 'graphql-schema-missing',
            name: null,
            state: 'failed',
        });
    });

    it('builds one version once, however many tabs read it', () => {
        const first = graphqlSchemaViewOf(savedFacts('type Query { a: Int }', 'view:shared'));
        const second = graphqlSchemaViewOf(savedFacts('type Query { a: Int }', 'view:shared'));

        expect(second.schema).toBe(first.schema);
    });
});
