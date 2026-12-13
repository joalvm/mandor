import { describe, expect, it } from 'vitest';

import { isFatalGraphqlClose } from '../../src/graphql/graphql-fatal-close.js';

describe('the closes a retry cannot mend (isFatalGraphqlClose)', () => {
    /** The codes the protocol gives its own meaning: a client that was refused or got it wrong. */
    it.each([
        [4400, 'bad request'],
        [4401, 'unauthorized'],
        [4406, 'subprotocol not acceptable'],
        [4409, 'subscriber already exists'],
        [4429, 'too many initialisation requests'],
        [4500, 'internal server error'],
        [4005, 'internal client error'],
        [4004, 'bad response'],
    ])('ends the tries on %i (%s)', (code) => {
        expect(isFatalGraphqlClose(code)).toBe(true);
    });

    /** The server can grant access, or answer in time, the next time: asking again is the remedy. */
    it.each([
        [4403, 'forbidden'],
        [4408, 'initialisation timeout'],
        [4499, 'terminated'],
        [4504, 'acknowledgement timeout'],
    ])('keeps trying after %i (%s)', (code) => {
        expect(isFatalGraphqlClose(code)).toBe(false);
    });

    /** A server that restarts or goes away says so with a standard code; one that errors does not. */
    it.each([1000, 1001, 1005, 1006, 1012, 1013, 1014])(
        'keeps trying after the standard close %i, which only says the server went away',
        (code) => {
            expect(isFatalGraphqlClose(code)).toBe(false);
        },
    );

    it.each([1002, 1003, 1007, 1008, 1009, 1010, 1011, 1015])(
        'ends the tries on the standard close %i, which says something was wrong',
        (code) => {
            expect(isFatalGraphqlClose(code)).toBe(true);
        },
    );

    it('leaves a code outside both ranges to a retry', () => {
        expect(isFatalGraphqlClose(3000)).toBe(false);
        expect(isFatalGraphqlClose(999)).toBe(false);
    });
});
