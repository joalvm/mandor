/** What XML 1.0 cannot hold at all, not even escaped: one such character breaks the document. */
const NOT_XML = /[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu;

const ESCAPES = new Map([
    ['&', '&amp;'],
    ['<', '&lt;'],
    ['>', '&gt;'],
    ['"', '&quot;'],
    ["'", '&apos;'],
]);

/** A reader folds a break or a tab of an attribute into a space unless it comes as a reference. */
const IN_ATTRIBUTE = new Map([...ESCAPES, ['\n', '&#10;'], ['\r', '&#13;'], ['\t', '&#9;']]);

function escaped(text: string, table: ReadonlyMap<string, string>, pattern: RegExp): string {
    return text.replace(NOT_XML, '').replace(pattern, (char) => table.get(char) ?? char);
}

/** Text as the content of an element. */
export function xmlText(text: string): string {
    return escaped(text, ESCAPES, /[&<>"']/gu);
}

/** Text as the value of an attribute, its breaks and tabs kept. */
export function xmlAttribute(text: string): string {
    return escaped(text, IN_ATTRIBUTE, /[&<>"'\n\r\t]/gu);
}
