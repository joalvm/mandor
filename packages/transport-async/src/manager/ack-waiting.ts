import type { AsyncClientSend } from '../client/async-client.js';
import type { SendConnectionRequest } from './connection-requests.js';
import { recordOf, type ActivityRecord } from '../activity/activity-record.js';

import type { LiveConnection } from './live-connection.js';

/**
 * What the waits read of a connection: the name it goes by, the sequence and the book of open
 * waits, and the timeline a wait that runs out writes to.
 */
export type AckBook = Pick<LiveConnection, 'acks' | 'ackSeq'> & {
    batcher: Pick<LiveConnection['batcher'], 'record'>;
    request: Pick<LiveConnection['request'], 'connectionId'>;
};

/**
 * Names one emission that asks for an answer: the record the timeline gets, and what the client
 * sends. Its wait is armed by `armAck` once the emission left, so one refused before leaving
 * leaves no wait behind.
 */
export function emissionOf(
    connection: AckBook,
    request: SendConnectionRequest,
): { record: ActivityRecord; send: AsyncClientSend } {
    const out: ActivityRecord = {
        ...recordOf('out', request.data, request.origin, request.event),
        ...(request.schemaUnmet === true ? { schemaUnmet: true } : {}),
    };

    // The record stays the text that was written; only the client learns what it spells.
    const mark = request.json === true ? { json: true } : {};

    if (request.expectAck === undefined) {
        return { record: out, send: { event: request.event, ...mark } };
    }

    const id = `ack-${connection.request.connectionId}-${String((connection.ackSeq += 1))}`;

    return {
        record: { ...out, id },
        send: {
            event: request.event,
            ack: { id, timeoutMs: request.expectAck.timeoutMs },
            ...mark,
        },
    };
}

/**
 * Opens the wait of an emission that left asking for an answer: it closes by itself when the
 * time runs out, and the timeline sees that close as one more frame, linked to the emission it
 * belonged to, so no entry stays hanging for ever.
 */
export function armAck(connection: AckBook, send: AsyncClientSend): void {
    if (send.ack === undefined) {
        return;
    }

    const { id, timeoutMs } = send.ack;
    const at = Date.now();
    const timer = setTimeout(() => {
        connection.acks.delete(id);
        connection.batcher.record({
            ...recordOf('in', '', undefined, send.event),
            elapsedMs: Date.now() - at,
            replyTo: id,
            timedOut: true,
        });
    }, timeoutMs);

    connection.acks.set(id, { at, event: send.event, timer });
}

/** The record of an answer: linked to the emission it closes, with the time it took. */
export function recordReply(
    connection: Pick<AckBook, 'acks'>,
    message: {
        data: string | Uint8Array;
        event?: string | undefined;
        replyTo?: string | undefined;
    },
): ActivityRecord {
    const elapsedMs = settleAck(connection, message.replyTo ?? '');

    return {
        ...recordOf('in', message.data, undefined, message.event),
        replyTo: message.replyTo,
        ...(elapsedMs === undefined ? {} : { elapsedMs }),
    };
}

/** Closes the wait an answer came for, and answers how long it took. */
export function settleAck(connection: Pick<AckBook, 'acks'>, replyTo: string): number | undefined {
    const waiting = connection.acks.get(replyTo);

    if (waiting === undefined) {
        return undefined;
    }

    clearTimeout(waiting.timer);
    connection.acks.delete(replyTo);

    return Date.now() - waiting.at;
}

/** Forgets every wait of a connection that is going away or being replaced. */
export function cancelAcks(connection: Pick<AckBook, 'acks'>): void {
    for (const waiting of connection.acks.values()) {
        clearTimeout(waiting.timer);
    }

    connection.acks.clear();
}
