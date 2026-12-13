import { describe, expect, it } from 'vitest';

import { createOperationItem, FormatError } from '../../src/index.js';

describe('createOperationItem', () => {
    it('makes an empty operation out of nothing but a name', () => {
        expect(createOperationItem({ name: 'Pedidos' })).toEqual({
            name: 'Pedidos',
            graphql: { query: '', variables: '' },
        });
    });

    it('keeps the block and the description given', () => {
        const operation = createOperationItem({
            name: 'Pedidos',
            description: '# Qué escucha',
            graphql: { query: '{ pedidos { id } }', variables: '' },
        });

        expect(operation.graphql.query).toBe('{ pedidos { id } }');
        expect(operation.description).toBe('# Qué escucha');
    });

    it('rejects a name that is only whitespace', () => {
        expect(() => createOperationItem({ name: '   ' })).toThrow(FormatError);
    });
});
