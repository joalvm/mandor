import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    cancelAcks,
    EXPIRED_ACKS_KEPT,
    recordReply,
    type AckBook,
} from '../../src/manager/ack-waiting.js';
import { ackBookOf, armedAck } from '../support/ack-book.js';

const WAIT_MS = 1_000;

/**
 * A wait that ran out is written to the timeline as a fault, and the activity is a record, not a
 * state: when the server answers after all, the answer is linked to its emission and says it came
 * late, and the fault is left as it was.
 */
describe('an answer that comes after its wait ran out', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    function emission(connection: AckBook): void {
        armedAck(connection, {
            connectionId: 'gateway',
            data: 'hola',
            event: 'chat:message',
            expectAck: { timeoutMs: WAIT_MS },
        });
    }

    function answerTo(connection: AckBook, id: string) {
        return recordReply(connection, { data: 'hola', event: 'chat:message', replyTo: id });
    }

    it('is linked to its emission, marked late, with the time since the emission left', () => {
        vi.useFakeTimers();
        const { connection, recorded } = ackBookOf();

        emission(connection);
        vi.advanceTimersByTime(WAIT_MS);
        vi.advanceTimersByTime(500);

        const record = answerTo(connection, 'ack-gateway-1');

        expect(record).toMatchObject({
            elapsedMs: 1_500,
            lateReply: true,
            replyTo: 'ack-gateway-1',
        });
        expect(recorded).toHaveLength(1);
    });

    it('is late once: the second answer to the same emission has nothing to be late for', () => {
        vi.useFakeTimers();
        const { connection } = ackBookOf();

        emission(connection);
        vi.advanceTimersByTime(WAIT_MS + 1);
        answerTo(connection, 'ack-gateway-1');

        expect(answerTo(connection, 'ack-gateway-1').lateReply).toBeUndefined();
    });

    it('is not marked when it answers an emission the connection never made', () => {
        vi.useFakeTimers();
        const { connection } = ackBookOf();

        emission(connection);
        vi.advanceTimersByTime(WAIT_MS + 1);

        const record = answerTo(connection, 'ack-gateway-9');

        expect(record.lateReply).toBeUndefined();
        expect(record.elapsedMs).toBeUndefined();
    });

    it('is not marked when it came in time', () => {
        vi.useFakeTimers();
        const { connection } = ackBookOf();

        emission(connection);
        vi.advanceTimersByTime(WAIT_MS - 1);

        const record = answerTo(connection, 'ack-gateway-1');

        expect(record.lateReply).toBeUndefined();
        expect(record.elapsedMs).toBe(WAIT_MS - 1);
    });

    it('finds the emission only among the last ones: the oldest is forgotten first', () => {
        vi.useFakeTimers();
        const { connection } = ackBookOf();

        for (let sent = 0; sent <= EXPIRED_ACKS_KEPT; sent += 1) {
            emission(connection);
        }

        vi.advanceTimersByTime(WAIT_MS);

        expect(connection.expiredAcks.size).toBe(EXPIRED_ACKS_KEPT);
        expect(answerTo(connection, 'ack-gateway-1').lateReply).toBeUndefined();
        expect(answerTo(connection, 'ack-gateway-2').lateReply).toBe(true);
        expect(answerTo(connection, `ack-gateway-${String(EXPIRED_ACKS_KEPT + 1)}`).lateReply).toBe(
            true,
        );
    });

    it('is forgotten with the connection: nothing is left to link a late answer to', () => {
        vi.useFakeTimers();
        const { connection } = ackBookOf();

        emission(connection);
        vi.advanceTimersByTime(WAIT_MS);
        cancelAcks(connection);

        expect(connection.expiredAcks.size).toBe(0);
        expect(answerTo(connection, 'ack-gateway-1').lateReply).toBeUndefined();
    });
});
