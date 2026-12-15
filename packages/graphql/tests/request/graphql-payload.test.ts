import { describe, expect, it } from 'vitest';

import { GraphqlPayloadError } from '../../src/request/graphql-payload-error.js';
import { graphqlPayload } from '../../src/request/graphql-payload.js';

const QUERY = 'query A { a } query B { b }';

function reasonOf(run: () => unknown): string | undefined {
    try {
        run();
    } catch (error) {
        return error instanceof GraphqlPayloadError ? error.reason : 'other';
    }

    return undefined;
}

describe('graphqlPayload', () => {
    it('writes the query alone when there are no variables nor operation name', () => {
        const text = graphqlPayload({ query: '{ a }', variables: '  ', operationName: undefined });

        expect(JSON.parse(text)).toEqual({ query: '{ a }' });
    });

    it('carries the variables as an object and the chosen operation', () => {
        const text = graphqlPayload({ query: QUERY, variables: '{"id": "1"}', operationName: 'B' });

        expect(JSON.parse(text)).toEqual({
            query: QUERY,
            variables: { id: '1' },
            operationName: 'B',
        });
    });

    it('reads variables with comments and trailing commas, as the editor lets them be written', () => {
        const text = graphqlPayload({
            query: '{ a }',
            variables: '{ // who\n "id": 1, }',
            operationName: '',
        });

        expect(JSON.parse(text)).toEqual({ query: '{ a }', variables: { id: 1 } });
    });

    /**
     * Nothing blocks a send: variables that are JSON go as the value they are, and a text that is
     * not JSON goes as a string, so the body stays JSON and the server answers what is wrong.
     */
    it.each([
        ['[1]', [1]],
        ['3', 3],
        ['null', null],
        ['{', '{'],
    ])('sends the variables %s as the server will read them', (variables, sent) => {
        const text = graphqlPayload({ query: '{ a }', variables });

        expect(JSON.parse(text)).toEqual({ query: '{ a }', variables: sent });
    });

    it('sends a query that does not parse as it was written, with the name it was given', () => {
        const text = graphqlPayload({ query: 'query {', variables: '', operationName: 'A' });

        expect(JSON.parse(text)).toEqual({ query: 'query {', operationName: 'A' });
    });

    it('refuses to send a subscription: the only one, or the one chosen', () => {
        const only = reasonOf(() => graphqlPayload({ query: 'subscription { t }', variables: '' }));
        const chosen = reasonOf(() =>
            graphqlPayload({
                query: 'query A { a } subscription S { t }',
                variables: '',
                operationName: 'S',
            }),
        );

        expect(only).toBe('subscription');
        expect(chosen).toBe('subscription');
    });

    it('sends a document that mixes operations when the chosen one is a query', () => {
        const text = graphqlPayload({
            query: 'query A { a } subscription S { t }',
            variables: '',
            operationName: 'A',
        });

        expect(JSON.parse(text)).toMatchObject({ operationName: 'A' });
    });

    /** A server refuses a document of several operations without a name: the first one runs. */
    it('sends the first named operation of several when none is chosen', () => {
        const text = graphqlPayload({ query: `{ c } ${QUERY}`, variables: '' });

        expect(JSON.parse(text)).toEqual({ query: `{ c } ${QUERY}`, operationName: 'A' });
    });

    it('sends anonymous operations without a name, since none of them has one', () => {
        const text = graphqlPayload({ query: '{ a } { b }', variables: '' });

        expect(JSON.parse(text)).toEqual({ query: '{ a } { b }' });
    });

    it('refuses a document whose first operation, run for lack of a choice, is a subscription', () => {
        const query = 'subscription S { t } query A { a }';

        expect(reasonOf(() => graphqlPayload({ query, variables: '' }))).toBe('subscription');
    });
});
