import { GraphqlPayloadError } from '@mandor/graphql';
import { failure, type Err, type ErrorCode } from '@mandor/ipc';
import type { SyncSendReason } from '@mandor/transport-sync';

import { failureOfRun } from '../failure/failure-of-run.js';
import { RepoFileError } from './repo-file-error.js';
import type { SyncTransport } from './sync-transport.js';

const CODE_OF_REASON: Record<SyncSendReason, ErrorCode> = {
    aborted: 'request-aborted',
    'timeout-connect': 'request-timeout',
    'timeout-total': 'request-timeout',
    tls: 'request-tls',
    'http-version': 'request-http-version',
    dns: 'request-unreachable',
    refused: 'request-unreachable',
    unreachable: 'request-unreachable',
    closed: 'request-closed',
    invalid: 'request-invalid',
    'redirect-scheme': 'request-redirect',
    'redirect-limit': 'request-redirect',
    'proxy-scheme': 'network-proxy',
    'too-large': 'request-too-large',
    scheme: 'request-failed',
    unknown: 'request-failed',
};

/**
 * The refusal a failed send comes back with. The transport it was handed says whether the error
 * is its own and why; the reason decides the code. The rest is an error of any run.
 */
export function failureOfSend(error: unknown, reasonOf: SyncTransport['sendReasonOf']): Err {
    const reason = reasonOf(error);

    if (reason !== undefined) {
        return failure(
            CODE_OF_REASON[reason],
            error instanceof Error ? error.message : String(error),
        );
    }

    if (error instanceof GraphqlPayloadError) {
        return failure('bad-request', error.message);
    }

    if (error instanceof RepoFileError) {
        return failure('request-file', error.message);
    }

    return failureOfRun(error);
}
