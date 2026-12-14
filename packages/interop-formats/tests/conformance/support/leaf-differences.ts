/** What stands for an empty list or an empty record: nothing under it, and still not nothing. */
const EMPTY_LIST = Symbol('empty list');
const EMPTY_RECORD = Symbol('empty record');

type Leaves = Map<string, unknown>;

function isList(value: unknown): value is readonly unknown[] {
    return Array.isArray(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !isList(value);
}

/** The children of a list or a record by the path each one has, or nothing for a leaf. */
function childrenOf(value: unknown, path: string): [string, unknown][] | undefined {
    if (isList(value)) {
        return value.map((each, index) => [`${path}[${String(index)}]`, each]);
    }

    if (isRecord(value)) {
        return Object.entries(value)
            .filter(([, each]) => each !== undefined)
            .map(([key, each]) => [path === '' ? key : `${path}.${key}`, each]);
    }

    return undefined;
}

function collect(value: unknown, path: string, into: Leaves): void {
    const children = childrenOf(value, path);

    if (children === undefined) {
        into.set(path, value);

        return;
    }

    if (children.length === 0) {
        into.set(path, isList(value) ? EMPTY_LIST : EMPTY_RECORD);

        return;
    }

    for (const [childPath, child] of children) {
        collect(child, childPath, into);
    }
}

function leavesOf(value: unknown): Leaves {
    const leaves: Leaves = new Map();

    collect(value, '', leaves);

    return leaves;
}

/**
 * The paths of the leaves two values do not share. A list is read by index, a record without the
 * order of its keys, a key that holds `undefined` as no key, and an empty list or record as a
 * leaf of its own: `[]` and nothing are not the same thing. The path of a leaf is its keys joined
 * by dots, with `[n]` for an index; the root of a bare value is the empty path.
 */
export function leafDifferences(before: unknown, after: unknown): string[] {
    const was = leavesOf(before);
    const now = leavesOf(after);
    const paths = new Set([...was.keys(), ...now.keys()]);

    return [...paths]
        .filter(
            (path) => !(was.has(path) && now.has(path) && Object.is(was.get(path), now.get(path))),
        )
        .sort();
}
