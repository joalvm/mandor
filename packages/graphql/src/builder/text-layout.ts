import { indentAt, lineEndOf, nextLineStartOf } from './text-lines.js';

/** How a text breaks its lines and indents one level. */
export type TextLayout = { eol: string; unit: string };

/** Two spaces and `\n`: what a text with no indented line gives no hint against. */
const DEFAULT_LAYOUT: TextLayout = { eol: '\n', unit: '  ' };

/** The indentation of every line that holds something besides blanks. */
function indentsOf(text: string): string[] {
    const indents: string[] = [];

    for (let start = 0; start < text.length; start = nextLineStartOf(text, start)) {
        const indent = indentAt(text, start);

        if (indent !== '' && start + indent.length < lineEndOf(text, start)) {
            indents.push(indent);
        }
    }

    return indents;
}

/** The unit of indentation: a tab when the text indents with tabs, else its narrowest run of spaces. */
function unitOf(text: string): string {
    const indents = indentsOf(text);
    const [first] = indents;

    if (first === undefined) {
        return DEFAULT_LAYOUT.unit;
    }

    if (first.startsWith('\t')) {
        return '\t';
    }

    return ' '.repeat(
        Math.min(
            ...indents.filter((indent) => !indent.startsWith('\t')).map(({ length }) => length),
        ),
    );
}

/** The line break and the indentation unit a text already uses. */
export function layoutOf(text: string): TextLayout {
    return { eol: text.includes('\r\n') ? '\r\n' : DEFAULT_LAYOUT.eol, unit: unitOf(text) };
}
