import type { PairLayout } from './json-pair.js';
import { descriptionBlocks } from './pair-comments.js';
import type { PairEntry } from './pair-entry.js';
import { prettyLines } from './pair-json-value.js';
import { scalarLiteral, stringLiteral } from './pair-text.js';

/** What a value is, line by line: one line for a text, a number or a boolean, many for a value shown as an object. */
function valueLines(entry: PairEntry, layout: PairLayout): string[] {
    return entry.opaque
        ? prettyLines(entry.pair.value, layout.indent)
        : [scalarLiteral(entry.pair.value, entry.pair.quoted)];
}

/**
 * The lines of one row, at a depth: its description in block comments, then its member (`"name":
 * value`) or, with no name, its element of a list. A row that is off has each of those lines turned
 * into a comment; the description stays a comment of its own.
 */
export function rowLines(
    entry: PairEntry,
    name: string | null,
    depth: number,
    layout: PairLayout,
): string[] {
    const pad = layout.indent.repeat(depth);
    const head = name === null ? '' : `${stringLiteral(name)}: `;
    const mark = entry.pair.enabled ? '' : '// ';
    const body = valueLines(entry, layout).map(
        (line, index) => `${pad}${mark}${index === 0 ? head : ''}${line}`,
    );

    return [...descriptionBlocks(entry.pair.description).map((block) => `${pad}${block}`), ...body];
}

/** The items of an object or a list as the lines of their text: a comma ends every item that has another after it. */
export function withCommas(items: readonly string[][]): string[] {
    return items.flatMap((item, position) =>
        position === items.length - 1
            ? item
            : item.map((line, index) => (index === item.length - 1 ? `${line},` : line)),
    );
}
