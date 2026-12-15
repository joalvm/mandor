import { isRecord } from '@mandor/interop-core';

/** The keys down to a place of the file: a name for a key of an object, an index for a list. */
type KeyPath = readonly (string | number)[];

/** The keys of `written` that `read` left out, below `path`, the nested ones included. */
function leftOut(written: unknown, read: unknown, path: KeyPath): KeyPath[] {
    if (Array.isArray(written) && Array.isArray(read)) {
        return written.flatMap((member: unknown, index) =>
            leftOut(member, read[index], [...path, index]),
        );
    }

    if (!isRecord(written) || !isRecord(read)) {
        return [];
    }

    return Object.entries(written).flatMap(([key, member]) =>
        Object.hasOwn(read, key) ? leftOut(member, read[key], [...path, key]) : [[...path, key]],
    );
}

/**
 * The keys a file wrote that its contract does not know. The schema drops a key it does not
 * list, so walking the value the file holds and the value the schema made of it side by side,
 * a key of an object that is in the first and not in the second is one it dropped. Lists go by
 * index, and a place where the two no longer have the same shape is not walked further.
 */
export function unknownKeys(written: unknown, read: unknown): KeyPath[] {
    return leftOut(written, read, []);
}
