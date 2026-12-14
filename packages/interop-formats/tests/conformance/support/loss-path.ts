import type { DegradationCode, OutlineLoss } from '@mandor/interop-core';

/**
 * One family of fields a format does not keep, and what says so: the note the person reads
 * before the document leaves, or the degradation the import answers with when it reads it back.
 */
export type LossRow =
    { path: RegExp; note: OutlineLoss } | { path: RegExp; degradation: DegradationCode };

const ANY_ENTRY = String.raw`\[[^\]]*\]`;
const ADDED_ENTRY = String.raw`\[\+[^\]]*\]`;
const ANY_FOLDERS = String.raw`(?:folders\[[^\]]*\]\.)*`;

const TOKENS = new Map([
    ['[]', ANY_ENTRY],
    ['[+]', ADDED_ENTRY],
    ['…', ANY_FOLDERS],
]);

function escaped(text: string): string {
    return text.replaceAll(/[$()*+.?[\\\]^{|}]/gu, String.raw`\$&`);
}

/**
 * The expression of a family of paths, anchored at both ends. `[]` stands for any entry of a
 * list, by index or by name, `[+]` for an entry the other side added, and `…` for the folders
 * between a collection and what it holds, at any depth: `at('collections[].…items[].auth.prefix')`.
 */
export function at(template: string): RegExp {
    const source = template
        .split(/(\[\+\]|\[\]|…)/u)
        .map((part) => TOKENS.get(part) ?? escaped(part))
        .join('');

    return new RegExp(`^${source}$`, 'u');
}
