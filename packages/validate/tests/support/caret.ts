/** A text written with a `|` where the caret stands: the text without it, and the offset. */
export function caret(written: string): { offset: number; text: string } {
    const offset = written.indexOf('|');

    if (offset < 0) {
        throw new Error('the text marks no caret');
    }

    return { offset, text: written.slice(0, offset) + written.slice(offset + 1) };
}
