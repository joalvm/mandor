import { jsoncSyntaxErrors, type DiagnosticsOf, type EditorDiagnostic } from '@mandor/ui';
import { unreadPairs, type PairNesting, type UnreadableAt } from '@mandor/validate';

/** What the check says of a text the rows cannot be read from, for each reason it has. */
export type ObjectCheckMessages = { object: string; offRow: string };

/**
 * The mark of a text the rows cannot be read from: over the line that turns a row off inside a
 * value that has no rows, which has nowhere to be kept, and over the whole text for the rest.
 */
function markOf(at: UnreadableAt, length: number, messages: ObjectCheckMessages): EditorDiagnostic {
    if (at.offRow) {
        return { from: at.from, message: messages.offRow, severity: 'error', to: at.to };
    }

    return { from: 0, message: messages.object, severity: 'error', to: length };
}

/**
 * Marks the text the rows cannot be read from when the editor has nothing to say: a text that is
 * valid JSON but not an object, or one with a line that turns off a row inside a value. What the
 * editor marks by its own syntax stands, and the two together are what the table cannot read, and
 * nothing else.
 */
export function objectCheckOf(nesting: PairNesting, messages: ObjectCheckMessages): DiagnosticsOf {
    return (text) => {
        const at = unreadPairs(text, nesting);

        if (at === null || jsoncSyntaxErrors(text).length > 0) {
            return [];
        }

        return [markOf(at, text.length, messages)];
    };
}
