import type { CollectionItem } from '@mandor/schema';
import { describe, expect, it } from 'vitest';

import type { InteropPayloadSchema } from '../../src/ir/interop-document.js';
import { registerItemSchema } from '../../src/workspace/register-item-schema.js';

function messageOf(name: string, body: Record<string, unknown>): CollectionItem {
    return { kind: 'message', name, tags: [], body };
}

describe('register-item-schema: the schema an item embeds', () => {
    it('is kept under the message name the item answers to', () => {
        const schemas: Record<string, InteropPayloadSchema> = {};

        registerItemSchema(messageOf('Saludo', { schema: '{}', messageName: 'Hola' }), schemas);

        expect(schemas).toEqual({ Hola: { text: '{}', extras: {} } });
    });

    it('is kept under the item name when it names no message', () => {
        const schemas: Record<string, InteropPayloadSchema> = {};

        registerItemSchema(messageOf('Saludo', { schema: '{"a":1}' }), schemas);

        expect(schemas).toEqual({ Saludo: { text: '{"a":1}', extras: {} } });
    });

    it('registers nothing for an empty or a missing schema', () => {
        const schemas: Record<string, InteropPayloadSchema> = {};

        registerItemSchema(messageOf('A', { schema: '' }), schemas);
        registerItemSchema(messageOf('B', {}), schemas);

        expect(schemas).toEqual({});
    });
});
