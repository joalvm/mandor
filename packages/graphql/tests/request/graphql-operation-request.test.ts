import { describe, expect, it } from 'vitest';

import { graphqlOperationRequest } from '../../src/request/graphql-operation-request.js';
import { GraphqlPayloadError } from '../../src/request/graphql-payload-error.js';

const OVER_HTTP = { subscriptions: false };
const OVER_A_SOCKET = { subscriptions: true };

function reasonOf(run: () => unknown): string | undefined {
    try {
        run();
    } catch (error) {
        return error instanceof GraphqlPayloadError ? error.reason : 'other';
    }

    return undefined;
}

describe('graphqlOperationRequest', () => {
    it('hands the query, the variables as an object and the operation to run', () => {
        const request = graphqlOperationRequest(
            { query: 'query A { a } query B { b }', variables: '{"id": 1}', operationName: 'B' },
            OVER_A_SOCKET,
        );

        expect(request).toEqual({
            query: 'query A { a } query B { b }',
            variables: { id: 1 },
            operationName: 'B',
        });
    });

    it('leaves the variables and the name out when there are none to say', () => {
        const request = graphqlOperationRequest({ query: '{ a }', variables: ' ' }, OVER_A_SOCKET);

        expect(request).toEqual({ query: '{ a }', variables: undefined, operationName: undefined });
    });

    /** A socket is where a subscription lives: only the way over HTTP has to refuse it. */
    it('lets a subscription go over a socket and refuses it over HTTP', () => {
        const input = { query: 'subscription S { t }', variables: '' };

        expect(graphqlOperationRequest(input, OVER_A_SOCKET).query).toBe('subscription S { t }');
        expect(reasonOf(() => graphqlOperationRequest(input, OVER_HTTP))).toBe('subscription');
    });

    it('still refuses what no way lets out: a broken query and broken variables', () => {
        const broken = reasonOf(() =>
            graphqlOperationRequest({ query: 'query {', variables: '' }, OVER_A_SOCKET),
        );
        const variables = reasonOf(() =>
            graphqlOperationRequest({ query: '{ a }', variables: '[1]' }, OVER_A_SOCKET),
        );

        expect(broken).toBe('syntax');
        expect(variables).toBe('variables');
    });
});
