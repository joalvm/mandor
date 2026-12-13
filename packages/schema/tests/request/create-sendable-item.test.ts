import { describe, expect, it } from 'vitest';

import { createSendableItem } from '../../src/request/create-sendable-item.js';

describe('createSendableItem', () => {
    it('makes a request of HTTP with nothing but a name, with the kind its file carries', () => {
        expect(createSendableItem({ kind: 'request', name: 'crear pedido' })).toEqual({
            kind: 'request',
            name: 'crear pedido',
            method: 'GET',
            url: '',
            query: [],
            headers: [],
            pathParams: [],
            body: { type: 'none' },
            examples: [],
            settings: {},
        });
    });

    it('makes a GraphQL request with an operation nobody wrote yet and no method nor body', () => {
        expect(createSendableItem({ kind: 'graphql', name: 'pedidos' })).toEqual({
            kind: 'graphql',
            name: 'pedidos',
            url: '',
            query: [],
            headers: [],
            pathParams: [],
            graphql: { query: '', variables: '' },
            examples: [],
            settings: {},
        });
    });
});
