import { describe, expect, it } from 'vitest';

import { graphqlCloseFault } from '../../../../../src/renderer/features/connections/lib/graphql-close-reasons.js';

describe('what a GraphQL close code says', () => {
    it.each([
        [4400, 'graphql-closed-bad-request'],
        [4401, 'graphql-closed-unauthorized'],
        [4403, 'graphql-closed-forbidden'],
        [4406, 'graphql-closed-subprotocol'],
        [4408, 'graphql-closed-init-timeout'],
        [4409, 'graphql-closed-already-subscribed'],
        [4429, 'graphql-closed-too-many-inits'],
        [4500, 'graphql-closed-server-error'],
        [4504, 'graphql-closed-ack-timeout'],
    ] as const)('explains %i with its own error', (code, error) => {
        expect(graphqlCloseFault({ code, reason: 'words' })).toEqual({
            code: error,
            known: true,
            message: `${String(code)} words`,
        });
    });

    it('reads a code outside the table as a lost connection, with its number and the server words', () => {
        expect(graphqlCloseFault({ code: 4999, reason: 'maintenance' })).toEqual({
            code: 'ws-connection-lost',
            known: false,
            message: '4999 maintenance',
        });
    });

    it('keeps just the number when the server sent no words', () => {
        expect(graphqlCloseFault({ code: 4401, reason: '' }).message).toBe('4401');
    });
});
