import { describe, expect, it } from 'vitest';

import { wsOperationStopRequestSchema } from '../../src/index.js';

describe('ws:operation-stop payload', () => {
    it('accepts the connection and the operation to end', () => {
        const request = {
            connectionId: 'gateway',
            operationId: '0b6b7a56-8b1f-4c43-9f43-2a1d6e2f6a11',
        };

        expect(wsOperationStopRequestSchema.parse(request)).toEqual(request);
    });

    it.each([
        { connectionId: 'not a slug', operationId: '0b6b7a56-8b1f-4c43-9f43-2a1d6e2f6a11' },
        { connectionId: 'gateway', operationId: 'one' },
        { connectionId: 'gateway' },
    ])('rejects %j', (request) => {
        expect(wsOperationStopRequestSchema.safeParse(request).success).toBe(false);
    });
});
