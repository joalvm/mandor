import { describe, expect, it } from 'vitest';

import { FormatError, parseCollectionItem, parseOperationItem } from '../../src/index.js';

const item = parseCollectionItem({
    kind: 'operation',
    name: 'Pedidos',
    graphql: { query: 'subscription { pedido { id } }', variables: '{"t":"{{tenant}}"}' },
    description: '# Qué escucha',
});

describe('parseOperationItem', () => {
    it('reads the keys of the kind that sit beside the envelope', () => {
        expect(parseOperationItem(item)).toEqual({
            name: 'Pedidos',
            graphql: { query: 'subscription { pedido { id } }', variables: '{"t":"{{tenant}}"}' },
            description: '# Qué escucha',
        });
    });

    it('reads an item that only has its envelope as an empty operation', () => {
        const fresh = parseCollectionItem({ kind: 'operation', name: 'Pedidos' });

        expect(parseOperationItem(fresh)).toEqual({
            name: 'Pedidos',
            graphql: { query: '', variables: '' },
        });
    });

    it('rejects a block that is not an object', () => {
        const wrong = parseCollectionItem({ ...item, graphql: 'query' });

        expect(() => parseOperationItem(wrong)).toThrow(FormatError);
    });

    it('drops the keys of another app instead of failing on them', () => {
        const foreign = parseCollectionItem({ ...item, retries: 3 });

        expect(parseOperationItem(foreign)).not.toHaveProperty('retries');
    });
});
