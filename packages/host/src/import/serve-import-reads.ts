import { parentPort } from 'node:worker_threads';

import { FormatInputError, ImportOtherAppError, type InteropFormat } from '@mandor/interop-core';
import { FormatVersionError } from '@mandor/schema';

import type { ImportReadReply, ImportReadRequest } from './import-worker-message.js';
import { readInThread } from './read-import.js';

function refusalOf(error: unknown): ImportReadReply | undefined {
    return error instanceof FormatInputError
        ? { kind: 'refused', problems: error.problems }
        : undefined;
}

function newerOf(error: unknown): ImportReadReply | undefined {
    return error instanceof FormatVersionError
        ? { kind: 'newer', found: error.found, supported: error.supported, file: error.file }
        : undefined;
}

function otherAppOf(error: unknown): ImportReadReply | undefined {
    return error instanceof ImportOtherAppError
        ? { kind: 'other-app', found: error.found, expected: error.expected }
        : undefined;
}

/**
 * The refusals main throws again with their class, as plain data that crosses the thread: the
 * window says to update, or that the file is of the other app, and not that the app broke.
 */
const REFUSALS = [refusalOf, newerOf, otherAppOf];

function replyOfFault(error: unknown): ImportReadReply {
    const refusal = REFUSALS.map((replyOf) => replyOf(error)).find((reply) => reply !== undefined);

    return (
        refusal ?? {
            kind: 'failed',
            message: error instanceof Error ? error.message : String(error),
        }
    );
}

/** The answer to one read: the format the request names reads the files, here. */
export async function answerRead(
    formats: readonly InteropFormat[],
    request: ImportReadRequest,
): Promise<ImportReadReply> {
    const format = formats.find((each) => each.id === request.formatId);

    if (format === undefined) {
        return { kind: 'failed', message: `the import worker lists no format ${request.formatId}` };
    }

    try {
        return { kind: 'read', read: await readInThread(format, request.files, request.scope) };
    } catch (error) {
        return replyOfFault(error);
    }
}

/**
 * The body of the worker of an import: it answers the one read main sends and main ends it.
 * Imported from the main thread it does nothing, since there is no parent to answer.
 */
export function serveImportReads(formats: readonly InteropFormat[]): void {
    const port = parentPort;

    if (port === null) {
        return;
    }

    port.once('message', (request: ImportReadRequest) => {
        void answerRead(formats, request).then((reply) => {
            port.postMessage(reply);
        });
    });
}
