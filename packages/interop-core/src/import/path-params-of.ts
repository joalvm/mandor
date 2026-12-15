import type { RequestLine } from '@mandor/schema';

/**
 * One path parameter a document declares: its name and the value it keeps apart, and what it
 * says of itself when the format has a place for it: a note, and whether it is switched off.
 */
export type PathParamRow = {
    name: string;
    value: string;
    description?: string | undefined;
    disabled?: boolean | undefined;
};

export type PathParams = { url: string; lines: RequestLine[] };

function escaped(name: string): string {
    return name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function lineOf(row: PathParamRow): RequestLine {
    return {
        key: row.name,
        value: row.value,
        enabled: row.disabled !== true,
        ...(row.description === undefined || row.description === ''
            ? {}
            : { description: row.description }),
    };
}

/**
 * Insomnia and Bruno write a path parameter `:name` in the url and keep its value apart; Mandor
 * writes `{name}` and keeps the value in `pathParams`. Only the names the request declares are
 * rewritten: a `:` anywhere else in a url is a port or part of the text.
 */
export function pathParamsOf(url: string, rows: readonly PathParamRow[]): PathParams {
    const named = rows.filter((row) => row.name !== '');
    const rewritten = named.reduce(
        (text, row) =>
            text.replace(
                new RegExp(`(^|/):${escaped(row.name)}(?=[/?#]|$)`, 'g'),
                (_, lead: string) => `${lead}{${row.name}}`,
            ),
        url,
    );

    return {
        url: rewritten,
        lines: named.map(lineOf),
    };
}
