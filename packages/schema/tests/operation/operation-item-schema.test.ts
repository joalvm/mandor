import { describe, expect, it } from 'vitest';

import { operationItemSchema } from '../../src/operation/operation-item-schema.js';

describe('operationItemSchema', () => {
    it('fills the defaults of an operation with only a name', () => {
        expect(operationItemSchema.parse({ name: 'Pedidos' })).toEqual({
            name: 'Pedidos',
            graphql: { query: '', variables: '' },
        });
    });

    it('reads an operation with everything it can say', () => {
        const operation = {
            name: 'Pedidos',
            description: 'Escucha los pedidos',
            graphql: {
                query: 'subscription Pedidos { pedido { id } }',
                variables: '{"tenant":"{{tenant}}"}',
                operationName: 'Pedidos',
            },
        };

        expect(operationItemSchema.parse(operation)).toEqual(operation);
    });

    it('refuses a name made of whitespace only', () => {
        expect(operationItemSchema.safeParse({ name: '  ' }).success).toBe(false);
    });

    it('refuses a block whose query is not text', () => {
        expect(operationItemSchema.safeParse({ name: 'x', graphql: { query: 3 } }).success).toBe(
            false,
        );
    });
});
