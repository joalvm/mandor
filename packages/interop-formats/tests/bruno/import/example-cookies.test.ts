import { describe, expect, it } from 'vitest';

import { cookiesOfHeaders } from '../../../src/bruno/import/example-cookies.js';
import { rowOf } from '../support/trees.js';

describe('cookiesOfHeaders', () => {
    it('reads the cookies an answer sets, in order, whatever the case of the header', () => {
        const rows = [
            rowOf('X-A', '1'),
            rowOf('Set-Cookie', 'a=1; Secure'),
            rowOf('set-cookie', 'b=2'),
            rowOf('X-B', '2'),
        ];

        expect(cookiesOfHeaders(rows)).toEqual([
            { name: 'a', value: '1', httpOnly: false, secure: true },
            { name: 'b', value: '2', httpOnly: false, secure: false },
        ]);
    });

    it('reads no cookie of a Set-Cookie it cannot read', () => {
        expect(cookiesOfHeaders([rowOf('Set-Cookie', 'a=1; Max-Age=60')])).toEqual([]);
    });

    /** An example a format wrote its cookie again for comes back with the one cookie, whole. */
    it('keeps the later of two lines that set the same cookie, where the first said it', () => {
        const rows = [
            rowOf('Set-Cookie', 'sid=1; Path=/; HttpOnly'),
            rowOf('Set-Cookie', 'b=2'),
            rowOf('Set-Cookie', 'sid=1; Domain=x; Path=/; HttpOnly'),
        ];

        expect(cookiesOfHeaders(rows)).toEqual([
            { name: 'sid', value: '1', domain: 'x', path: '/', httpOnly: true, secure: false },
            { name: 'b', value: '2', httpOnly: false, secure: false },
        ]);
    });

    it('keeps two cookies of one name that a domain or a path tells apart', () => {
        const rows = [
            rowOf('Set-Cookie', 'a=1; Path=/x'),
            rowOf('Set-Cookie', 'a=2; Path=/y'),
            rowOf('Set-Cookie', 'a=3; Domain=x'),
            rowOf('Set-Cookie', 'a=4; Domain=y'),
        ];

        expect(cookiesOfHeaders(rows).map(({ value }) => value)).toEqual(['1', '2', '3', '4']);
    });

    it('has nothing for an answer with no headers', () => {
        expect(cookiesOfHeaders([])).toEqual([]);
    });
});
