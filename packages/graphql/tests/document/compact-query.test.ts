import { describe, expect, it } from 'vitest';

import { compactQuery } from '../../src/document/compact-query.js';

describe('putting a query on one line', () => {
    it('drops the breaks, the indents and the comments a server ignores', () => {
        expect(
            compactQuery('# all of them\nquery Users {\n  users {\n    id\n    name\n  }\n}\n'),
        ).toBe('query Users{users{id name}}');
    });

    /** A string is a value of the query: what it holds reaches the server as written. */
    it('keeps a string as it was written, its spaces included', () => {
        expect(compactQuery('{ a(text: "two  words, kept") }')).toBe(
            '{a(text:"two  words, kept")}',
        );
    });

    it('leaves a query that does not split into tokens to its author', () => {
        expect(compactQuery('{ a(text: "open')).toBe('{ a(text: "open');
    });
});
