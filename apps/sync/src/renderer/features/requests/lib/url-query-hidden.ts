import type { RequestLine } from '@mandor/schema';

/** A row of the query as the bar shows it, and the place it had in the list before, when it had one. */
export type ShownLine = { at: number | undefined; line: RequestLine };

/**
 * The query with the rows the bar does not show put back, each behind the row it had in front:
 * the nearest one before it that is still shown. A row with none before it goes first. They
 * keep their order among themselves, whatever order the shown ones took.
 */
export function withHiddenLines(
    previous: readonly RequestLine[],
    shown: readonly ShownLine[],
): RequestLine[] {
    const slotOf = new Map(
        shown.flatMap(({ at }, slot) => (at === undefined ? [] : [[at, slot] as const])),
    );
    const hidden: { after: number; line: RequestLine }[] = [];
    let reach = -1;

    previous.forEach((line, at) => {
        const slot = slotOf.get(at);

        if (slot !== undefined) {
            reach = Math.max(reach, slot);

            return;
        }

        if (!line.enabled) {
            hidden.push({ after: reach, line });
        }
    });

    const behind = (slot: number): RequestLine[] =>
        hidden.filter((each) => each.after === slot).map((each) => each.line);

    return [...behind(-1), ...shown.flatMap((each, slot) => [each.line, ...behind(slot)])];
}
