import { describe, expect, it } from 'vitest';

import { runOperationKind } from '../../src/request/operation-to-run.js';

describe('runOperationKind', () => {
    it('is what the only operation does, chosen or not', () => {
        expect(runOperationKind('query Hero { hero }', undefined)).toBe('query');
        expect(runOperationKind('mutation Save { save }', '')).toBe('mutation');
        expect(runOperationKind('subscription Ticks { ticks }', undefined)).toBe('subscription');
    });

    it('is what an anonymous operation does when it is the only one', () => {
        expect(runOperationKind('{ hero }', undefined)).toBe('query');
        expect(runOperationKind('mutation { save }', undefined)).toBe('mutation');
        expect(runOperationKind('subscription { ticks }', undefined)).toBe('subscription');
    });

    it('is what the operation the person chose among several does', () => {
        const document = 'query A { a } mutation B { b } subscription C { c }';

        expect(runOperationKind(document, 'A')).toBe('query');
        expect(runOperationKind(document, 'B')).toBe('mutation');
        expect(runOperationKind(document, 'C')).toBe('subscription');
    });

    it('is what the first named operation does when several are written and none is chosen, as a send does', () => {
        expect(runOperationKind('{ x } mutation A { a } subscription B { b }', undefined)).toBe(
            'mutation',
        );
        expect(runOperationKind('subscription A { a } query B { b }', '')).toBe('subscription');
    });

    /** A server refuses several operations without a name, so none of them runs and none has a kind. */
    it('is nothing when several are written, none is chosen and none has a name', () => {
        expect(runOperationKind('{ a } mutation { b }', undefined)).toBeNull();
    });

    /** The same rule as the name a send runs: a name the document does not have runs nothing. */
    it('is nothing when the chosen name is not in the document', () => {
        expect(runOperationKind('subscription A { a }', 'Z')).toBeNull();
        expect(runOperationKind('query A { a } mutation B { b }', 'Z')).toBeNull();
    });

    it('is nothing for a document that does not parse', () => {
        expect(runOperationKind('subscription {', undefined)).toBeNull();
    });

    it('is nothing for a document with fragments and no operation', () => {
        expect(runOperationKind('fragment F on Query { hero }', undefined)).toBeNull();
        expect(runOperationKind('', undefined)).toBeNull();
    });
});
