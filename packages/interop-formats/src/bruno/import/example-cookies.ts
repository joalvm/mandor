import { cookieOfSetCookie } from '@mandor/interop-core';
import type { ResponseCookie } from '@mandor/schema';

import type { BrunoRow } from '../document/bruno-tree.js';

const SET_COOKIE = 'set-cookie';

function cookieOfRow(row: BrunoRow): ResponseCookie | undefined {
    return row.name.toLowerCase() === SET_COOKIE ? cookieOfSetCookie(row.value) : undefined;
}

/**
 * Whether a line sets again the cookie an earlier one set: the same name, where the earlier says
 * no domain or the same, and no path or the same. A jar keeps one of them, the later; so does an
 * example, whose cookie a format with no field for it writes again, whole, after the headers.
 */
function setsAgain(earlier: ResponseCookie, later: ResponseCookie): boolean {
    return (
        earlier.name === later.name &&
        (earlier.domain === undefined || earlier.domain === later.domain) &&
        (earlier.path === undefined || earlier.path === later.path)
    );
}

/**
 * The cookies the headers of an answer set, in their order. The headers stay as they came: they
 * are what the server answered, and the cookies are what Mandor reads of them.
 */
export function cookiesOfHeaders(rows: readonly BrunoRow[]): ResponseCookie[] {
    return rows.reduce<ResponseCookie[]>((cookies, row) => {
        const cookie = cookieOfRow(row);

        if (cookie === undefined) {
            return cookies;
        }

        const again = cookies.findIndex((earlier) => setsAgain(earlier, cookie));

        return again < 0 ? [...cookies, cookie] : cookies.with(again, cookie);
    }, []);
}
