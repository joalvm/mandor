import { itemPartsOf, itemTrail } from '@mandor/collections';
import type { CollectionNode } from '@mandor/schema';

/**
 * Where what a composer holds is filed, outermost first, ending in its name: the folders it hangs
 * from in the collection. Free text has no file behind it and so no trail.
 */
export function composerTrail(
    resource: string,
    name: string,
    nodes: readonly CollectionNode[],
): string[] {
    const parts = resource === '' ? null : itemPartsOf(resource);

    return parts === null ? [] : [...itemTrail(nodes, parts.path), name];
}
