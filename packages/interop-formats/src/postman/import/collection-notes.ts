import { degradation, type Degradation, isRecord } from '@mandor/interop-core';

import type { PostmanCollection, PostmanItem } from '../document/postman-collection-schema.js';
import { extrasOf } from './extras-of.js';

const ROOT_CONSUMED = ['info', 'item', 'auth', 'event', 'variable'];

/**
 * What the import leaves behind in a collection, one sentence each and each once: the
 * descriptions of variables, which Mandor keeps no description for, and every key of the root
 * nothing reads. The rows of parameters and headers keep theirs.
 */
export function notesOf(collection: PostmanCollection): Degradation[] {
    const items = allItems(collection.item);
    const notes: Degradation[] = [];

    if ([...(collection.variable ?? []), ...items.flatMap(variablesOf)].some(describes)) {
        notes.push(degradation('descriptionsNotKept'));
    }

    for (const key of Object.keys(extrasOf(collection, ROOT_CONSUMED))) {
        notes.push(degradation('collectionKeyNotImported', { key }));
    }

    return notes;
}

function allItems(items: readonly PostmanItem[]): PostmanItem[] {
    return items.flatMap((item) => [item, ...allItems(item.item ?? [])]);
}

function variablesOf(item: PostmanItem): unknown[] {
    return Array.isArray(item.variable) ? item.variable : [];
}

function describes(row: unknown): boolean {
    return isRecord(row) && row['description'] !== undefined && row['description'] !== null;
}
