/** The runs of consecutive items that give the same key: the same key apart, in another run, is another one. */
export function runsOf<Item>(
    items: readonly Item[],
    keyOf: (item: Item) => boolean | string,
): Item[][] {
    const runs: Item[][] = [];
    let last: boolean | string | undefined;

    items.forEach((item) => {
        const key = keyOf(item);
        const run = runs.at(-1);

        if (run === undefined || key !== last) {
            runs.push([item]);
        } else {
            run.push(item);
        }

        last = key;
    });

    return runs;
}
