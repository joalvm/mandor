/**
 * The next number to try for each wanted name, by the set it is told apart in: a collection of
 * thousands of requests of one name would otherwise walk every number already given on each one.
 */
const NEXT_COUNT = new WeakMap<Set<string>, Map<string, number>>();

/**
 * The name to use for `wanted` among the names already taken: itself, or the first of
 * `wanted (2)`, `wanted (3)`… that is free. The name goes into `taken`.
 */
export function uniqueName(taken: Set<string>, wanted: string): string {
    const next = nextCounts(taken);
    let name = wanted;
    let count = next.get(wanted) ?? 2;

    while (taken.has(name)) {
        name = `${wanted} (${String(count)})`;
        count += 1;
    }

    next.set(wanted, count);
    taken.add(name);

    return name;
}

function nextCounts(taken: Set<string>): Map<string, number> {
    const known = NEXT_COUNT.get(taken);

    if (known !== undefined) {
        return known;
    }

    const next = new Map<string, number>();

    NEXT_COUNT.set(taken, next);

    return next;
}
