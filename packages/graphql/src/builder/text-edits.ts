/** Replaces the text from `start` to `end` with `text`; an empty range inserts, an empty text deletes. */
export type TextEdit = { start: number; end: number; text: string };

/**
 * Applies edits that do not overlap, the last first so the offsets of the others stay true.
 * Everything outside the edited ranges comes out byte for byte.
 */
export function applyTextEdits(text: string, edits: readonly TextEdit[]): string {
    return [...edits]
        .sort((one, other) => other.start - one.start)
        .reduce(
            (result, edit) => result.slice(0, edit.start) + edit.text + result.slice(edit.end),
            text,
        );
}
