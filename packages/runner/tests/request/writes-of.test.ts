import { describe, expect, it } from 'vitest';

import { createRequestItem, type HttpSend, type SendableBody } from '@mandor/schema';

import { writesOf } from '../../src/request/writes-of.js';

function send(method: string, body: SendableBody = { type: 'none' }): HttpSend {
    return { ...createRequestItem({ name: 'Echo' }), method, body };
}

function graphql(query: string, operationName?: string): HttpSend {
    return send('POST', { type: 'graphql', query, variables: '', operationName });
}

describe('whether a request writes what the server keeps', () => {
    it.each(['GET', 'HEAD', 'OPTIONS', 'QUERY', 'get', 'Options', 'query'])(
        'reads when it is a %s',
        (method) => {
            expect(writesOf(send(method))).toBe(false);
        },
    );

    it.each(['POST', 'PUT', 'PATCH', 'DELETE', 'post', 'PROPFIND'])(
        'writes when it is a %s',
        (method) => {
            expect(writesOf(send(method, { type: 'json', content: '{}' }))).toBe(true);
        },
    );

    it('keeps a request with no body that is not a read as a write', () => {
        expect(writesOf(send('DELETE'))).toBe(true);
    });
});

describe('whether a GraphQL request writes what the server keeps', () => {
    it('reads when the operation is a query', () => {
        expect(writesOf(graphql('query Hero { hero }'))).toBe(false);
        expect(writesOf(graphql('{ hero }'))).toBe(false);
    });

    it('writes when the operation is a mutation', () => {
        expect(writesOf(graphql('mutation Save { save }'))).toBe(true);
    });

    it('reads when the operation is a subscription, which no HTTP send carries', () => {
        expect(writesOf(graphql('subscription Ticks { ticks }'))).toBe(false);
    });

    it('goes by the operation the request runs when the query holds several', () => {
        const query = 'query Read { hero } mutation Save { save }';

        expect(writesOf(graphql(query, 'Read'))).toBe(false);
        expect(writesOf(graphql(query, 'Save'))).toBe(true);
    });

    it.each(['', 'query {', 'query { hero(id: {{id}}) }'])(
        'writes when the document cannot be read: the server may run what it makes of `%s`',
        (query) => {
            expect(writesOf(graphql(query))).toBe(true);
        },
    );
});
