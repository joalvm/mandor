import { describe, expect, it } from 'vitest';

import {
    forgetOperations,
    rejectAnswers,
    type LiveOperation,
    type OperationBook,
} from '../../src/manager/operation-book.js';
import { OperationError } from '../../src/manager/operation-error.js';

const PAYLOAD = { query: '{ hello }' };

/** A silent operation, and what its caller ends up holding. */
function silent(): { operation: LiveOperation; failure: () => unknown } {
    let failure: unknown;
    const operation: LiveOperation = {
        payload: PAYLOAD,
        origin: undefined,
        answer: {
            resolve: () => undefined,
            reject: (error) => {
                failure = error;
            },
            answered: false,
        },
        resume: false,
    };

    return { operation, failure: () => failure };
}

describe('the book of live operations', () => {
    /** A subscription is the person's wish to keep listening: it outlives the socket, a question does not. */
    it('tells the callers waiting on a lost socket, and keeps what asked nobody', () => {
        const waiting = silent();
        const book: OperationBook = new Map([
            ['question', waiting.operation],
            ['listening', { payload: PAYLOAD, origin: 'Pulso', answer: undefined, resume: true }],
        ]);

        rejectAnswers(book);

        expect(waiting.failure()).toBeInstanceOf(OperationError);
        expect(waiting.failure()).toMatchObject({ reason: 'connection-lost' });
        expect([...book.keys()]).toEqual(['listening']);
    });

    it('forgets everything when the connection goes away, and tells the callers first', () => {
        const waiting = silent();
        const book: OperationBook = new Map([
            ['question', waiting.operation],
            ['listening', { payload: PAYLOAD, origin: undefined, answer: undefined, resume: true }],
        ]);

        forgetOperations(book);

        expect(waiting.failure()).toMatchObject({ reason: 'connection-lost' });
        expect(book.size).toBe(0);
    });
});
