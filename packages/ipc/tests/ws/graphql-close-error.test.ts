import { describe, expect, it } from 'vitest';

import { graphqlCloseError } from '../../src/index.js';

describe('what a close code of the GraphQL protocol says', () => {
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
        expect(graphqlCloseError(code)).toBe(error);
    });

    it('says nothing of a code the protocol does not give a meaning', () => {
        expect(graphqlCloseError(4999)).toBeUndefined();
        expect(graphqlCloseError(1006)).toBeUndefined();
    });
});
