import { describe, expect, it } from 'vitest';

import { GraphqlPayloadError } from '@mandor/graphql';
import { failure, type ErrorCode } from '@mandor/ipc';
import { sendReasonOf, SyncSendError, type SyncSendReason } from '@mandor/transport-sync';

import { NetworkFileError } from '../../src/network/network-file-error.js';
import { failureOfSend } from '../../src/request/failure-of-send.js';
import { RepoFileError } from '../../src/request/repo-file-error.js';

describe('the code a failed send comes back with', () => {
    it.each<[SyncSendReason, string]>([
        ['aborted', 'request-aborted'],
        ['timeout-connect', 'request-timeout'],
        ['timeout-total', 'request-timeout'],
        ['tls', 'request-tls'],
        ['http-version', 'request-http-version'],
        ['dns', 'request-unreachable'],
        ['refused', 'request-unreachable'],
        ['unreachable', 'request-unreachable'],
        ['closed', 'request-closed'],
        ['invalid', 'request-invalid'],
        ['redirect-scheme', 'request-redirect'],
        ['redirect-limit', 'request-redirect'],
        ['proxy-scheme', 'network-proxy'],
        ['too-large', 'request-too-large'],
        ['scheme', 'request-failed'],
        ['unknown', 'request-failed'],
    ])('names `%s` as %s', (reason, code) => {
        expect(failureOfSend(new SyncSendError(reason, 'boom'), sendReasonOf)).toEqual(
            failure(code as never, 'boom'),
        );
    });

    /** The transport decides what is its own: runner never checks a class it is not handed. */
    it('takes the reason the transport gives, whatever was thrown', () => {
        expect(failureOfSend('cut', () => 'aborted')).toEqual(failure('request-aborted', 'cut'));
    });

    it('names a file the request could not read', () => {
        expect(failureOfSend(new RepoFileError('x'), sendReasonOf).error.code).toBe('request-file');
    });

    it.each<[GraphqlPayloadError['reason'], ErrorCode]>([
        ['variables', 'graphql-variables-invalid'],
        ['syntax', 'graphql-query-syntax'],
        ['subscription', 'graphql-subscription-over-http'],
    ])('names a GraphQL payload that cannot be built by its `%s`', (reason, code) => {
        const error = new GraphqlPayloadError(reason, 'line 1, column 8');

        expect(failureOfSend(error, sendReasonOf)).toEqual(failure(code, 'line 1, column 8'));
    });

    it('leaves what is not of the send to the codes of any run', () => {
        const gone = new NetworkFileError('ca.pem', new Error('ENOENT'));

        expect(failureOfSend(gone, sendReasonOf).error.code).toBe('network-file');
        expect(failureOfSend(new Error('who knows'), sendReasonOf).error.code).toBe('unknown');
    });
});
