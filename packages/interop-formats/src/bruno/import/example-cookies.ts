import type { ResponseCookie } from '@mandor/schema';

import type { BrunoRow } from '../document/bruno-tree.js';

const SET_COOKIE = 'set-cookie';

type SameSite = NonNullable<ResponseCookie['sameSite']>;

const SAME_SITES = new Map<string, SameSite>([
    ['strict', 'strict'],
    ['lax', 'lax'],
    ['none', 'none'],
]);

type WithValue = (cookie: ResponseCookie, value: string) => ResponseCookie | undefined;

/** What an attribute with a value sets of the cookie; one with no entry here has no place. */
const WITH_VALUE = new Map<string, WithValue>([
    ['domain', (cookie, domain) => ({ ...cookie, domain })],
    ['path', (cookie, path) => ({ ...cookie, path })],
    ['expires', (cookie, expires) => ({ ...cookie, expires })],
    [
        'samesite',
        (cookie, value) => {
            const sameSite = SAME_SITES.get(value.toLowerCase());

            return sameSite === undefined ? undefined : { ...cookie, sameSite };
        },
    ],
]);

/** What an attribute with no value sets of the cookie. */
const FLAGS = new Map<string, (cookie: ResponseCookie) => ResponseCookie>([
    ['httponly', (cookie) => ({ ...cookie, httpOnly: true })],
    ['secure', (cookie) => ({ ...cookie, secure: true })],
]);

function attributeOf(cookie: ResponseCookie | undefined, part: string): ResponseCookie | undefined {
    const cut = part.indexOf('=');
    const name = (cut < 0 ? part : part.slice(0, cut)).trim().toLowerCase();

    if (cookie === undefined) {
        return undefined;
    }

    return cut < 0
        ? FLAGS.get(name)?.(cookie)
        : WITH_VALUE.get(name)?.(cookie, part.slice(cut + 1).trim());
}

/**
 * The cookie a `Set-Cookie` line sets: its name and value, then the attributes Mandor keeps. A
 * line that has an attribute Mandor has no field for, or no name, is not read as a cookie.
 */
export function cookieOfSetCookie(line: string): ResponseCookie | undefined {
    const [pair = '', ...attributes] = line.split(';');
    const cut = pair.indexOf('=');

    if (cut <= 0) {
        return undefined;
    }

    const bare: ResponseCookie = {
        name: pair.slice(0, cut).trim(),
        value: pair.slice(cut + 1).trim(),
        httpOnly: false,
        secure: false,
    };

    return attributes.reduce<ResponseCookie | undefined>(
        (cookie, part) => attributeOf(cookie, part),
        bare,
    );
}

function cookieOfRow(row: BrunoRow): ResponseCookie | undefined {
    return row.name.toLowerCase() === SET_COOKIE ? cookieOfSetCookie(row.value) : undefined;
}

/**
 * The cookies the headers of an answer set, in their order. The headers stay as they came: they
 * are what the server answered, and the cookies are what Mandor reads of them.
 */
export function cookiesOfHeaders(rows: readonly BrunoRow[]): ResponseCookie[] {
    return rows.flatMap((row) => {
        const cookie = cookieOfRow(row);

        return cookie === undefined ? [] : [cookie];
    });
}

/** The name of the cookie a `Set-Cookie` line sets, whatever else it says; empty with none. */
export function setCookieNameOf(line: string): string {
    return (line.split(';')[0]?.split('=')[0] ?? '').trim();
}
