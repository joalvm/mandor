import { CloseCode } from 'graphql-ws/client';
import { describe, expect, it } from 'vitest';

import { isFatalClosure } from '../../src/manager/fatal-closure.js';

/** The close that ends a socket, as the server said it. */
function closing(code: number): { code: number; reason: string } {
    return { code, reason: '' };
}

describe('which closes end the tries to come back (isFatalClosure)', () => {
    it('ends them on a GraphQL connection refused or answered wrong by the protocol', () => {
        expect(isFatalClosure('graphql', closing(CloseCode.Unauthorized))).toBe(true);
        expect(isFatalClosure('graphql', closing(CloseCode.BadRequest))).toBe(true);
    });

    it('lets a GraphQL connection try again when the server only went away', () => {
        expect(isFatalClosure('graphql', closing(1001))).toBe(false);
        expect(isFatalClosure('graphql', closing(1006))).toBe(false);
    });

    it('lets a WebSocket and a Socket.IO connection try again whatever the code was', () => {
        expect(isFatalClosure('websocket', closing(CloseCode.Unauthorized))).toBe(false);
        expect(isFatalClosure('socketio', closing(CloseCode.BadRequest))).toBe(false);
    });
});
