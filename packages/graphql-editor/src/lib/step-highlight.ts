/** How far each arrow moves the highlight of a list the focus does not enter. */
const STEPS = new Map([
    ['ArrowDown', 1],
    ['ArrowUp', -1],
]);

/** Where an arrow takes the highlight, held inside the list; `null` for any other key. */
export function stepHighlight(key: string, at: number, count: number): number | null {
    const step = STEPS.get(key);

    if (step === undefined || count === 0) {
        return null;
    }

    return Math.min(Math.max(at + step, 0), count - 1);
}
