import { describe, expect, it } from 'vitest';

import { operationAt } from '../../src/document/operation-at.js';

const TWO = 'query Users { users }\n\nquery User { user }';

describe('the operation the caret stands in', () => {
    it('names the operation whose text holds the caret', () => {
        expect(operationAt(TWO, TWO.indexOf('user }'))).toBe('User');
        expect(operationAt(TWO, 0)).toBe('Users');
    });

    it('counts the closing brace as part of its operation', () => {
        expect(operationAt(TWO, TWO.indexOf('}') + 1)).toBe('Users');
    });

    /** Between two operations nothing is chosen: the one chosen before keeps running. */
    it('names nothing while the caret stands between operations', () => {
        expect(operationAt(TWO, TWO.indexOf('\n\n') + 1)).toBeUndefined();
    });

    it('names nothing in a document of one operation, which needs no name to run', () => {
        expect(operationAt('query Users { users }', 3)).toBeUndefined();
    });

    it('names nothing in a fragment or an anonymous operation', () => {
        const query = 'query A { ...F } fragment F on Q { a } { b }';

        expect(operationAt(query, query.indexOf('fragment'))).toBeUndefined();
        expect(operationAt(query, query.indexOf('{ b }'))).toBeUndefined();
    });

    it('names nothing while the document does not parse', () => {
        expect(operationAt('query A { a } query B {', 2)).toBeUndefined();
    });
});
