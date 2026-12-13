import { describe, expect, it } from 'vitest';

import { composesOperations } from '../../../src/renderer/operation-composer/composes-operations.js';

describe('which transports compose operations', () => {
    it('is GraphQL alone: the other two send raw frames', () => {
        expect(composesOperations('graphql')).toBe(true);
        expect(composesOperations('websocket')).toBe(false);
        expect(composesOperations('socketio')).toBe(false);
    });
});
