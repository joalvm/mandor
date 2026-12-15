import { isRecord } from '@mandor/interop-core';
import { currentItemOf } from '@mandor/schema';

type Root = Record<string, unknown>;

/** An item as the disk reads it: a request of HTTP with a GraphQL body, from before GraphQL had a kind, is the GraphQL one. */
function itemAsToday(item: unknown): unknown {
    if (!isRecord(item) || typeof item['kind'] !== 'string' || !isRecord(item['body'])) {
        return item;
    }

    const current = currentItemOf(item['kind'], item['body']);

    return current.converted ? { ...item, kind: current.kind, body: current.fields } : item;
}

/** The list a record holds under a key with each member changed; nothing when the key holds no list. */
function listAsToday(holder: Root, key: string, each: (member: unknown) => unknown): Root {
    const list = holder[key];

    return Array.isArray(list) ? { [key]: list.map(each) } : {};
}

/** A collection or a folder with every item below it, at any depth, as the disk reads it. */
function folderAsToday(folder: unknown): unknown {
    if (!isRecord(folder)) {
        return folder;
    }

    return {
        ...folder,
        ...listAsToday(folder, 'items', itemAsToday),
        ...listAsToday(folder, 'folders', folderAsToday),
    };
}

/**
 * The file as the disk would read what it holds. A file of the second version that an older
 * release wrote can keep a GraphQL request the way that release did, as a request of HTTP, and
 * the contract describes the form the disk keeps today; reading goes through the same conversion
 * the disk and the imports use, so such a file is read and not refused. It only serves to check
 * the file: what is read from it stays as the file wrote it, and the import converts it.
 */
export function rootAsToday(root: Root): Root {
    return { ...root, ...listAsToday(root, 'collections', folderAsToday) };
}
