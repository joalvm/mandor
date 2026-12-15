import { describe, expect, it } from 'vitest';

import {
    cookieOfSetCookie,
    cookiesOfHeaders,
    setCookieNameOf,
} from '../../../src/bruno/import/example-cookies.js';
import { rowOf } from '../support/trees.js';

describe('cookieOfSetCookie', () => {
    it('reads the name and the value of a cookie that sets nothing else', () => {
        expect(cookieOfSetCookie('sid=abc')).toEqual({
            name: 'sid',
            value: 'abc',
            httpOnly: false,
            secure: false,
        });
    });

    it('keeps the value whole when it holds an equals sign', () => {
        expect(cookieOfSetCookie('t=a=b')).toMatchObject({ name: 't', value: 'a=b' });
    });

    it('reads each attribute Mandor has a field for, whatever its case', () => {
        expect(
            cookieOfSetCookie(
                'sid=abc; Domain=x.test; PATH=/app; Expires=Wed, 01 Jan 2031 00:00:00 GMT; SameSite=Lax; HttpOnly; Secure',
            ),
        ).toEqual({
            name: 'sid',
            value: 'abc',
            domain: 'x.test',
            path: '/app',
            expires: 'Wed, 01 Jan 2031 00:00:00 GMT',
            sameSite: 'lax',
            httpOnly: true,
            secure: true,
        });
    });

    it.each(['Strict', 'none'])('reads the SameSite %s', (word) => {
        expect(cookieOfSetCookie(`a=1; SameSite=${word}`)?.sameSite).toBe(word.toLowerCase());
    });

    it.each(['a=1; Max-Age=60', 'a=1; Partitioned', 'a=1; SameSite=Odd', 'a=1; Priority=High'])(
        'does not read %s: an attribute with no field is a header to keep',
        (line) => {
            expect(cookieOfSetCookie(line)).toBeUndefined();
        },
    );

    it.each(['', '=x', 'no-equals', ' ; Secure'])('does not read %j: it has no name', (line) => {
        expect(cookieOfSetCookie(line)).toBeUndefined();
    });
});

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

    it('has nothing for an answer with no headers', () => {
        expect(cookiesOfHeaders([])).toEqual([]);
    });
});

describe('setCookieNameOf', () => {
    it('names the cookie a line sets, whatever else the line says', () => {
        expect(setCookieNameOf(' sid =abc; Max-Age=60')).toBe('sid');
        expect(setCookieNameOf('a=1')).toBe('a');
    });

    it('names nothing for a line with no name', () => {
        expect(setCookieNameOf('=x')).toBe('');
        expect(setCookieNameOf('')).toBe('');
    });
});
