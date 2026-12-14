import { parseTree, type Node } from 'jsonc-parser';

/** A `{{name}}` template: a value the parser cannot read until it is resolved. */
const TEMPLATE = /\{\{[^}]*\}\}/gu;

/** The text the key of a member stands for, or nothing while the member has none yet. */
function keyOf(member: Node): string[] {
    const [key] = member.children ?? [];

    return typeof key?.value === 'string' ? [key.value] : [];
}

/**
 * How many variables the text of an operation writes: the keys of its object, however deep their
 * values go. The text is JSON as the editor of it reads it, so comments and a trailing comma
 * pass, a text left halfway counts the keys already written, and a template stands for a value
 * even bare, where the parser would lose the keys after it. A key written twice is one variable.
 * Anything but an object writes none.
 */
export function writtenVariables(text: string): number {
    const root = parseTree(text.replace(TEMPLATE, '0'), [], { allowTrailingComma: true });

    if (root?.type !== 'object') {
        return 0;
    }

    return new Set((root.children ?? []).flatMap(keyOf)).size;
}
