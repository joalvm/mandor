import { describe, expect, it } from 'vitest';

import { wsOperationStartRequestSchema } from '../../src/index.js';

const OPERATION = '0b6b7a56-8b1f-4c43-9f43-2a1d6e2f6a11';

describe('ws:operation-start payload', () => {
    /** The renderer never resolves: what travels is the block as written and where it belongs. */
    it('accepts the block as the person wrote it, with its item', () => {
        const request = {
            connectionId: 'gateway',
            workspaceId: 'payments',
            operationId: OPERATION,
            block: { query: 'subscription { paid(id: "{{id}}") }', variables: '{"id": "{{id}}"}' },
            origin: 'Pago confirmado',
            itemPath: 'pagos/confirmado',
        };

        expect(wsOperationStartRequestSchema.parse(request)).toEqual(request);
    });

    it('accepts an operation nobody saved, and fills the block a person left empty', () => {
        const parsed = wsOperationStartRequestSchema.parse({
            connectionId: 'gateway',
            workspaceId: 'payments',
            operationId: OPERATION,
            block: {},
            origin: null,
            itemPath: null,
        });

        expect(parsed.block).toEqual({ query: '', variables: '' });
    });

    /** A server closes a socket that repeats an id, so one the window made up must be a real one. */
    it('rejects an operation id that is not a UUID', () => {
        const result = wsOperationStartRequestSchema.safeParse({
            connectionId: 'gateway',
            workspaceId: 'payments',
            operationId: 'one',
            block: { query: '{ a }', variables: '' },
            origin: null,
            itemPath: null,
        });

        expect(result.success).toBe(false);
    });

    it('rejects a payload that carries resolved data instead of the block', () => {
        const result = wsOperationStartRequestSchema.safeParse({
            connectionId: 'gateway',
            workspaceId: 'payments',
            operationId: OPERATION,
            payload: { query: '{ a }' },
            origin: null,
            itemPath: null,
        });

        expect(result.success).toBe(false);
    });
});
