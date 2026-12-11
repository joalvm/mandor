import { describe, expect, it } from 'vitest';

import { runOperationName } from '../../src/request/operation-to-run.js';

describe('runOperationName', () => {
    it('is the name of the only operation, chosen or not', () => {
        expect(runOperationName('query Hero { hero }', undefined)).toBe('Hero');
        expect(runOperationName('query Hero { hero }', '')).toBe('Hero');
    });

    it('is the operation the person chose among several', () => {
        expect(runOperationName('query A { a } query B { b }', 'B')).toBe('B');
    });

    it('is the first named operation when several are written and none is chosen, as a send does', () => {
        expect(runOperationName('{ x } query A { a } query B { b }', undefined)).toBe('A');
    });

    it('is nothing for an anonymous operation', () => {
        expect(runOperationName('{ hero }', undefined)).toBeUndefined();
    });

    it('is nothing when the chosen name is not in the document, or none can be told', () => {
        expect(runOperationName('query A { a }', 'Z')).toBeUndefined();
        expect(runOperationName('{ a } { b }', undefined)).toBeUndefined();
    });

    it('is nothing for a document that does not parse: the editor says why', () => {
        expect(runOperationName('query {', undefined)).toBeUndefined();
    });
});
