import { describe, expect, it } from 'vitest';

import { urlWithQuery } from '../../src/index.js';

describe('a url with its query appended', () => {
    it('keeps the query it already had as it was, and the fragment last', () => {
        const url = urlWithQuery('http://h.test/x?a=1%202+3#top', { written: [['b', '2']] });

        expect(url).toBe('http://h.test/x?a=1%202+3&b=2#top');
    });

    it('writes the rows first and the literal pairs after them', () => {
        const url = urlWithQuery('http://h.test/x', {
            written: [['q%20', 'a+b']],
            literal: [['key', 'a+b %20']],
        });

        expect(url).toBe('http://h.test/x?q%20=a+b&key=a%2Bb+%2520');
    });

    it('writes a row with the characters a query holds as they are', () => {
        const url = urlWithQuery('http://h.test/x', {
            written: [['next=a', '/a/b:c@d?x=1,2']],
        });

        expect(url).toBe('http://h.test/x?next%3Da=/a/b:c@d?x=1,2');
    });

    it('leaves a url with nothing to add as the parser reads it', () => {
        expect(urlWithQuery('http://h.test', { written: [] })).toBe('http://h.test/');
    });

    it('throws on a url that is not absolute', () => {
        expect(() => urlWithQuery('/x', { written: [] })).toThrow(TypeError);
    });

    it('keeps a `&` and a `#` of a value inside it, after a query written in the url', () => {
        const url = urlWithQuery('http://h.test/x?a=1', { written: [['q', 'b&c#d']] });

        expect(url).toBe('http://h.test/x?a=1&q=b%26c%23d');
    });

    /** The setter of `search` takes one leading `?` for its own. */
    it('keeps the `?` a row starts with', () => {
        expect(urlWithQuery('http://h.test/x', { written: [['?a', '1']] })).toBe(
            'http://h.test/x??a=1',
        );
    });

    it('keeps the second `?` of a query written in the url', () => {
        expect(urlWithQuery('http://h.test/x??b=1', { written: [['c', '2']] })).toBe(
            'http://h.test/x??b=1&c=2',
        );
    });
});
