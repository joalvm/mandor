import { typedUrlText } from '@mandor/schema';
import { encodePathValue, mapPathPlaceholders } from '@mandor/vars';

export type FilledPath = { ok: true; url: string } | { ok: false; name: string };

/**
 * Puts the value of each `{name}` of the path of the url, encoded to sit inside one segment, or as
 * typed with `encode` off. The first row of a name wins; a name with no row is the answer, and the
 * send refuses by it.
 */
export function fillPathParams(
    url: string,
    rows: readonly [string, string][],
    { encode = true }: { encode?: boolean | undefined } = {},
): FilledPath {
    const write = encode ? encodePathValue : typedUrlText;
    const missing: string[] = [];

    const filled = mapPathPlaceholders(url, (name, placeholder) => {
        const row = rows.find(([key]) => key === name);

        if (row === undefined) {
            missing.push(name);

            return placeholder;
        }

        return write(row[1]);
    });
    const [first] = missing;

    return first === undefined ? { ok: true, url: filled } : { ok: false, name: first };
}
