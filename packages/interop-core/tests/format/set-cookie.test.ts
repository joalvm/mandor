import { describe, expect, it } from 'vitest';

import { cookieOfSetCookie, saysCookie, setCookieOf } from '../../src/format/set-cookie.js';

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

describe('setCookieOf', () => {
    it('writes each field the cookie has, as a Set-Cookie line', () => {
        expect(
            setCookieOf({
                name: 'sid',
                value: '1',
                domain: 'x',
                path: '/',
                expires: 'mañana',
                httpOnly: true,
                secure: true,
                sameSite: 'lax',
            }),
        ).toBe('sid=1; Domain=x; Path=/; Expires=mañana; HttpOnly; Secure; SameSite=lax');
        expect(setCookieOf({ name: 'a', value: '', httpOnly: false, secure: false })).toBe('a=');
    });
});

describe('saysCookie', () => {
    const COOKIE = {
        name: 'sid',
        value: '1',
        domain: 'x',
        path: '/',
        httpOnly: true,
        secure: false,
    };

    it('finds the cookie in a line that reads as it, whatever the order and the case', () => {
        expect(saysCookie('sid=1; httponly; path=/; DOMAIN=x', COOKIE)).toBe(true);
        expect(saysCookie(setCookieOf(COOKIE), COOKIE)).toBe(true);
    });

    it.each([
        'sid=1; Path=/; HttpOnly',
        'sid=2; Domain=x; Path=/; HttpOnly',
        'sid=1; Domain=x; Path=/; Max-Age=60; HttpOnly',
    ])('does not find it in %s, which gives back another cookie or none', (line) => {
        expect(saysCookie(line, COOKIE)).toBe(false);
    });
});
