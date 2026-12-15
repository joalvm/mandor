import { recordOf, withGraphql } from '../activity/activity-record.js';
import type { OperationsChannel } from '../client/async-client.js';
import { WsClientError } from '../client/ws-client-error.js';
import type { GraphqlEvent } from '../graphql/graphql-protocol.js';
import type { StartOperationRequest, StopOperationRequest } from './connection-requests.js';
import type { LiveConnection } from './live-connection.js';
import type { Answer, LiveOperation } from './operation-book.js';
import { OperationError } from './operation-error.js';

/**
 * How long a silent operation waits for the server's answer before it gives up and tells the
 * server so: what a request waits by default.
 */
const SILENT_ANSWER_MS = 30_000;

/** The way a connection carries operations. Only a GraphQL one has it. */
function channelOf(connection: LiveConnection): OperationsChannel {
    const channel = connection.client.operations;

    if (channel === undefined) {
        throw new OperationError('connection-not-graphql');
    }

    return channel;
}

function recordFrame(
    connection: LiveConnection,
    text: string,
    event: GraphqlEvent,
    origin: string | undefined,
): void {
    connection.batcher.record(withGraphql(recordOf('out', text, origin, undefined), event));
}

/** Writes the start of an operation; one that answers its caller leaves no trace on the timeline. */
function writeStart(connection: LiveConnection, id: string, operation: LiveOperation): void {
    const text = channelOf(connection).start(id, operation.payload);

    if (operation.answer === undefined) {
        recordFrame(connection, text, { kind: 'start', operationId: id }, operation.origin);
    }
}

/**
 * Opens an operation on the connection. It throws what keeps it from being written, so the
 * caller turns it into a rejection. A silent operation settles with the server's answer, or
 * with `timeout` once its deadline passes; any other settles at once, and what comes back
 * reaches the timeline.
 */
export function startOperation(
    connection: LiveConnection,
    request: StartOperationRequest,
): Promise<unknown> {
    const { operationId, payload, origin } = request;

    channelOf(connection);

    if (connection.client.state !== 'open') {
        throw new WsClientError('send', connection.client.state);
    }

    const resume = request.resume ?? false;

    // An operation is held only once its start left: one the socket refused was never started,
    // and nothing is lost or asked again for it.
    if (request.silent !== true) {
        const operation = { payload, origin, answer: undefined, resume };

        writeStart(connection, operationId, operation);
        connection.operations.set(operationId, operation);

        return Promise.resolve(undefined);
    }

    return new Promise((resolve, reject) => {
        // The deadline starts once the start left: a start the socket refused waits for nothing.
        const deadline: { timer?: ReturnType<typeof setTimeout> } = {};
        const answer = {
            resolve: (value: unknown) => {
                clearTimeout(deadline.timer);
                resolve(value);
            },
            reject: (error: OperationError) => {
                clearTimeout(deadline.timer);
                reject(error);
            },
            answered: false,
        };
        const operation = { payload, origin, answer, resume };

        writeStart(connection, operationId, operation);
        connection.operations.set(operationId, operation);
        deadline.timer = setTimeout(() => {
            endOperation(connection, operationId, 'timeout');
        }, request.timeoutMs ?? SILENT_ANSWER_MS);
    });
}

/**
 * Ends an operation, and tells the server unless the socket is down: an operation the new socket
 * would have asked again for is forgotten, not asked.
 */
function endOperation(
    connection: LiveConnection,
    operationId: string,
    reason: 'stopped' | 'timeout',
): void {
    const operation = connection.operations.get(operationId);

    if (operation === undefined) {
        return;
    }

    connection.operations.delete(operationId);
    operation.answer?.reject(new OperationError(reason));

    if (connection.client.state !== 'open') {
        return;
    }

    const text = channelOf(connection).stop(operationId);

    if (text !== undefined && operation.answer === undefined) {
        recordFrame(connection, text, { kind: 'stop', operationId }, operation.origin);
    }
}

/** Ends an operation the person stopped. */
export function stopOperation(connection: LiveConnection, request: StopOperationRequest): void {
    endOperation(connection, request.operationId, 'stopped');
}

function settle(answer: Answer, event: GraphqlEvent): void {
    if (answer.answered) {
        return;
    }

    answer.answered = true;

    if (event.kind === 'next') {
        answer.resolve(event.payload);

        return;
    }

    answer.reject(new OperationError('rejected', event.payload));
}

/**
 * What the server said about an operation that is alive: a finished one leaves the book, and a
 * silent one hands its answer to the caller. True when the frame was swallowed that way, so it
 * stays off the timeline.
 */
export function answerOperation(connection: LiveConnection, event: GraphqlEvent): boolean {
    const id = event.operationId ?? '';
    const operation = connection.operations.get(id);

    if (operation === undefined) {
        return false;
    }

    if (event.kind === 'complete' || event.kind === 'error') {
        connection.operations.delete(id);
    }

    if (operation.answer === undefined) {
        return false;
    }

    settle(operation.answer, event);

    return true;
}

/**
 * What a socket that dropped leaves behind: the operations that do not resume are given up, each
 * with a local frame on the timeline. Nobody knows if the server ran them, and asking again would
 * run them twice, so the window is told the result is unknown instead. The silent ones are not
 * here: their caller already heard the loss.
 */
export function loseOperations(connection: LiveConnection): void {
    for (const [id, operation] of connection.operations) {
        if (operation.answer === undefined && !operation.resume) {
            connection.operations.delete(id);
            recordFrame(connection, '', { kind: 'lost', operationId: id }, operation.origin);
        }
    }
}

/** A new socket asks again for what the lost one was carrying, under the names it had. */
export function resendOperations(connection: LiveConnection): void {
    for (const [id, operation] of connection.operations) {
        writeStart(connection, id, operation);
    }
}
