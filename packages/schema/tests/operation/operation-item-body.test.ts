import { describe, expect, it } from 'vitest';

import { createOperationItem } from '../../src/index.js';
import { operationItemBody } from '../../src/operation/operation-item-body.js';

describe('operationItemBody', () => {
    it('writes the keys of the kind flat, with the block under its own key', () => {
        const operation = createOperationItem({
            name: 'Pedidos',
            description: '# Qué escucha',
            graphql: { query: '{ a }', variables: '{"x":1}', operationName: 'Pedidos' },
        });

        expect(operationItemBody(operation)).toEqual({
            graphql: { query: '{ a }', variables: '{"x":1}', operationName: 'Pedidos' },
            description: '# Qué escucha',
        });
    });

    /**
     * A key the body names with nothing behind it tells the writer the field is gone; leaving the
     * key out would mean «do not touch it», and the description somebody erased would stay.
     */
    it('names every key it owns, so an emptied description comes out of the file', () => {
        const body = operationItemBody(createOperationItem({ name: 'Pedidos' }));

        expect(Object.keys(body)).toEqual(['graphql', 'description']);
        expect(body['description']).toBeUndefined();
    });
});
