import type { Node } from 'jsonc-parser';

/** What a word of the standard is said by among the texts: its group and its name. */
export type SchemaDoc = {
    group: 'dialect' | 'encoding' | 'format' | 'keyword' | 'type';
    name: string;
};

/** What a suggestion is: a keyword, a value of the standard, a reference or a property name. */
export type SchemaSuggestionKind = 'keyword' | 'property' | 'reference' | 'value';

/**
 * One thing the schema editor offers where the caret is. `insert` is a snippet, with its places
 * to fill; a text of its own goes through `snippetText`, or the editor reads its `$` as a
 * variable and writes it empty. `from` and `to` are the offsets it replaces, `filter` the text
 * the typed letters are matched against, and `retrigger` asks for the list again once it is
 * written, for a value whose own choices come next.
 */
export type SchemaSuggestion = {
    detail?: string;
    doc?: SchemaDoc;
    filter: string;
    from: number;
    insert: string;
    kind: SchemaSuggestionKind;
    label: string;
    retrigger: boolean;
    /** What the schema of a body says of the value, in the words its author wrote. */
    said?: string;
    sort: string;
    to: number;
};

/** The stretch of text a suggestion replaces, and whether it starts at a quote. */
export type Replaced = { from: number; quoted: boolean; to: number };

/** The letters of a bare word the caret is typing, before a quote is written. */
const BARE_WORD = /[\w$.-]*$/;

function holdsCaret(node: Node, offset: number): boolean {
    return (
        (node.type === 'string' || node.type === 'property') &&
        node.offset < offset &&
        offset <= node.offset + node.length
    );
}

/** Whether a string node ends with its own closing quote, on the line it opened. */
function isClosed(text: string, node: Node): boolean {
    const written = text.slice(node.offset, node.offset + node.length);

    return written.length > 1 && written.endsWith('"') && !written.includes('\n');
}

/**
 * What a suggestion replaces at the caret: the whole string being typed when it is closed, up to
 * the caret when it runs on (an unclosed string swallows the rest of its line), or the bare word
 * before the caret.
 */
export function replacedAt(text: string, offset: number, node: Node | undefined): Replaced {
    if (node !== undefined && holdsCaret(node, offset)) {
        const to = isClosed(text, node) ? node.offset + node.length : offset;

        return { from: node.offset, quoted: true, to };
    }

    // The word always matches, empty when nothing bare stands before the caret.
    return { from: text.slice(0, offset).search(BARE_WORD), quoted: false, to: offset };
}

/** The first character written after a stretch, past blanks: what decides a colon or a comma. */
export function nextAfter(text: string, to: number): string {
    return text.slice(to).trimStart().charAt(0);
}

/** A text written into a snippet as it is: its own `$`, `}` and `\` are not places to fill. */
export function snippetText(text: string): string {
    return text.replace(/[$}\\]/g, '\\$&');
}

/** A text written as a JSON string, kept as it is inside the snippet that writes it. */
export function jsonText(text: string): string {
    return snippetText(JSON.stringify(text));
}

/** How a member is written by what follows it: a key alone before a colon, a comma before a key. */
const WRITTEN_BEFORE: Readonly<Record<string, (key: string, value: string) => string>> = {
    '"': (key, value) => `${key}: ${value},`,
    ':': (key) => key,
};

/** The written form of a member: its key as a JSON string, its value and what keeps the object whole after it. */
export function memberText(key: string, value: string, next: string): string {
    const written = WRITTEN_BEFORE[next];
    const name = jsonText(key);

    if (written === undefined) {
        return `${name}: ${value}`;
    }

    return written(name, value);
}

/** The text the typed letters are matched against: the label, behind its quote when typed. */
export function filterOf(label: string, replaced: Replaced): string {
    return replaced.quoted ? `"${label}"` : label;
}
