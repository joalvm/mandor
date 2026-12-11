import { createRequestItem } from '@mandor/schema';
import { describe, expect, it } from 'vitest';

import { historyGraphqlOf } from '../../../../src/main/history/history-graphql-of.js';
import { graphqlItemOf } from './history-fixture.js';

describe('the block a send leaves in its entry', () => {
    it('is none for a request of HTTP, whose entry stays as it always was', () => {
        expect(
            historyGraphqlOf({ kind: 'request', ...createRequestItem({ name: 'Crear' }) }),
        ).toBeUndefined();
    });

    it('names the operation a GraphQL request runs, chosen or the only one', () => {
        expect(
            historyGraphqlOf(graphqlItemOf({ query: 'query Hero { a }', variables: '' })),
        ).toEqual({
            operationName: 'Hero',
        });
        expect(
            historyGraphqlOf(
                graphqlItemOf({
                    query: 'query A { a } query B { b }',
                    variables: '',
                    operationName: 'A',
                }),
            ),
        ).toEqual({ operationName: 'A' });
    });

    it('is the block alone when the operation has no name', () => {
        expect(historyGraphqlOf(graphqlItemOf({ query: '{ a }', variables: '' }))).toEqual({});
    });
});
