import { describe, expect, it } from 'vitest';

import { sendableItemSchema } from '../../src/request/sendable-item.js';

describe('sendableItemSchema', () => {
    it('reads a request of HTTP by its kind, with the defaults of one', () => {
        const parsed = sendableItemSchema.parse({ kind: 'request', name: 'Login', method: 'POST' });

        expect(parsed).toMatchObject({ kind: 'request', method: 'POST', body: { type: 'none' } });
    });

    it('reads a GraphQL request by its kind, without method nor body', () => {
        const parsed = sendableItemSchema.parse({
            kind: 'graphql',
            name: 'hero',
            method: 'GET',
            graphql: { query: '{ hero { name } }' },
        });

        expect(parsed).toMatchObject({
            kind: 'graphql',
            graphql: { query: '{ hero { name } }', variables: '' },
        });
        expect(parsed).not.toHaveProperty('method');
        expect(parsed).not.toHaveProperty('body');
    });

    it('moves the schemas an old file kept by status into the examples, in either kind', () => {
        const example = { name: 'ok', status: '200', contentType: 'application/json', body: '{}' };
        const old = { examples: [example], responseSchemas: { '200': '{}' } };

        for (const kind of ['request', 'graphql']) {
            const parsed = sendableItemSchema.parse({ kind, name: 'x', ...old });

            expect(parsed.examples[0]?.schema).toBe('{}');
        }
    });

    it('refuses a kind that is sent some other way, or none', () => {
        expect(sendableItemSchema.safeParse({ kind: 'message', name: 'x' }).success).toBe(false);
        expect(sendableItemSchema.safeParse({ name: 'x' }).success).toBe(false);
    });
});
