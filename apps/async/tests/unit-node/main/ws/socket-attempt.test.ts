import { describe, expect, it } from 'vitest';

import { GraphqlPayloadError } from '@mandor/graphql';
import type { Empty, ErrorCode, Result } from '@mandor/ipc';

import { socketAttempt } from '../../../../src/main/ws/socket-attempt.js';

/** What the window is told when what it asked of a socket throws this. */
function toldOf(thrown: Error): Promise<Result<Empty>> {
    return socketAttempt('ws-send-failed', () => Promise.reject(thrown));
}

describe('what a GraphQL payload that cannot be built is told as', () => {
    it.each<[GraphqlPayloadError['reason'], ErrorCode]>([
        ['variables', 'graphql-variables-invalid'],
        ['syntax', 'graphql-query-syntax'],
        ['subscription', 'graphql-subscription-over-http'],
    ])('names `%s` by %s and keeps the detail for the log', async (reason, code) => {
        await expect(toldOf(new GraphqlPayloadError(reason, 'line 1, column 8'))).resolves.toEqual({
            ok: false,
            error: { code, message: 'line 1, column 8' },
        });
    });

    it('gives a failure nobody names the code of the attempt', async () => {
        await expect(toldOf(new Error('who knows'))).resolves.toMatchObject({
            ok: false,
            error: { code: 'ws-send-failed' },
        });
    });
});
