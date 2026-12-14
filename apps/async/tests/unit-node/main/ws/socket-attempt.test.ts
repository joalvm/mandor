import { describe, expect, it } from 'vitest';

import { GraphqlPayloadError } from '@mandor/graphql';
import type { Empty, ErrorCode, Result } from '@mandor/ipc';
import { OperationError } from '@mandor/transport-async';

import { socketAttempt } from '../../../../src/main/ws/socket-attempt.js';

/** What the window is told when what it asked of a socket throws this. */
function toldOf(thrown: Error): Promise<Result<Empty>> {
    return socketAttempt('ws-open-failed', () => Promise.reject(thrown));
}

describe('what a GraphQL payload that cannot be built is told as', () => {
    it.each<[GraphqlPayloadError['reason'], ErrorCode]>([
        ['variables', 'graphql-variables-invalid'],
        ['syntax', 'graphql-query-syntax'],
        ['subscription', 'graphql-subscription-over-http'],
    ])('tells %s as %s and keeps the detail for the log', async (reason, code) => {
        await expect(toldOf(new GraphqlPayloadError(reason, 'line 1, column 8'))).resolves.toEqual({
            ok: false,
            error: { code, message: 'line 1, column 8' },
        });
    });
});

describe('what an operation that got no answer is told as', () => {
    it.each<[OperationError['reason'], ErrorCode]>([
        ['connection-not-graphql', 'graphql-connection-not-graphql'],
        ['connection-lost', 'ws-connection-lost'],
        ['rejected', 'graphql-operation-rejected'],
        ['stopped', 'ws-send-failed'],
        ['timeout', 'request-timeout'],
    ])('tells %s as %s', async (reason, code) => {
        await expect(toldOf(new OperationError(reason))).resolves.toEqual({
            ok: false,
            error: { code, message: `operation failed: ${reason}` },
        });
    });
});

describe('what a failure nobody names is told as', () => {
    it('gives it the code of the attempt', async () => {
        await expect(toldOf(new Error('who knows'))).resolves.toMatchObject({
            ok: false,
            error: { code: 'ws-open-failed' },
        });
    });
});
