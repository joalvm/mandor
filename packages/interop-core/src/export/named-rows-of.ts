import type { RequestLine } from '@mandor/schema';

/** One row of a table the way Insomnia and Bruno write it: a name, a value, and `disabled`. */
export type NamedRow = {
    name: string;
    value: string;
    description?: string;
    disabled?: true;
};

function namedRowOf(line: RequestLine): NamedRow {
    return {
        name: line.key,
        value: line.value,
        ...(line.enabled ? {} : { disabled: true as const }),
    };
}

/** The rows of a table of the request: a row half typed is not a row, and one switched off stays. */
export function namedRowsOf(lines: readonly RequestLine[]): NamedRow[] {
    return lines.filter((line) => line.key !== '').map(namedRowOf);
}

/** The same rows for a format that gives a row a description of its own: what a row says of itself goes. */
export function describedRowsOf(lines: readonly RequestLine[]): NamedRow[] {
    return lines
        .filter((line) => line.key !== '')
        .map((line) => ({
            ...namedRowOf(line),
            ...(line.description === undefined || line.description === ''
                ? {}
                : { description: line.description }),
        }));
}
