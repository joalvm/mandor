import { describe, expect, it } from 'vitest';

import { parseSendableItem } from '../../src/request/parse-sendable-item.js';

describe('reading the request an item of the collection sends', () => {
    it('reads a request of HTTP with the kind of its item', () => {
        const body = { url: 'https://api.test/orders', method: 'POST' };

        expect(
            parseSendableItem({ kind: 'request', name: 'Create', tags: [], body }),
        ).toMatchObject({
            kind: 'request',
            name: 'Create',
            method: 'POST',
        });
    });

    it('reads a GraphQL request with the kind of its item', () => {
        const body = { url: 'https://api.test/graphql', graphql: { query: '{ hero { name } }' } };

        expect(parseSendableItem({ kind: 'graphql', name: 'Hero', tags: [], body })).toMatchObject({
            kind: 'graphql',
            name: 'Hero',
            graphql: { query: '{ hero { name } }', variables: '' },
        });
    });

    /** The kind is the envelope's: a body that says another one never changes how it leaves. */
    it('takes the kind from the item, never from its body', () => {
        const body = { kind: 'graphql', url: 'https://api.test/' };

        expect(parseSendableItem({ kind: 'request', name: 'x', tags: [], body }).kind).toBe(
            'request',
        );
    });

    it('refuses an item that is sent some other way', () => {
        expect(() => parseSendableItem({ kind: 'note', name: 'x', tags: [], body: {} })).toThrow();
    });
});
