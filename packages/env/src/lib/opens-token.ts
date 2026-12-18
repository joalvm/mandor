/** Whether the caret at `at` just typed the `{{` that opens a token with no close after it. */
export function opensToken(text: string, at: number | null): at is number {
    return (
        at !== null && at >= 2 && text.startsWith('{{', at - 2) && text.slice(at, at + 2) !== '}}'
    );
}

/**
 * Whether a `}` typed at `at` lands on the close of the token it is written in: the close drawn in
 * advance, which the person is typing out themselves. It steps over that brace instead of doubling it.
 */
export function stepsOverClose(text: string, at: number | null): at is number {
    if (at === null || text[at] !== '}') {
        return false;
    }

    const open = text.lastIndexOf('{{', at - 2);

    return open !== -1 && !text.slice(open + 2, at).includes('}}');
}
