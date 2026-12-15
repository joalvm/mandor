import type { OutlineNode, WorkspaceData } from '@mandor/interop-core';
import { describe, expect, it } from 'vitest';

import { FULL_ASYNC_WORKSPACE } from './full-async-workspace.js';
import { chainTo, entityIdOf } from './support/outline-place.js';

function nodeOf(id: string, children: OutlineNode[] = []): OutlineNode {
    return { id, kind: 'folder', label: id, children };
}

describe('entityIdOf', () => {
    const piece: WorkspaceData = FULL_ASYNC_WORKSPACE;

    it('names the deepest collection, folder or item a path goes through, by its place', () => {
        expect(
            entityIdOf('collections[1:B].folders[0:F].folders[2:G].items[3:x].body.headers', piece),
        ).toBe('collection/1/folder/0/folder/2/item/3');
        expect(entityIdOf('collections[0:A].settings.variables[+zona]', piece)).toBe(
            'collection/0',
        );
    });

    it('names an environment or a connection by the id it has in the piece', () => {
        const [environment] = piece.environments;
        const [connection] = piece.connections;

        expect(entityIdOf('environments[0:E].variables[1:v]', piece)).toBe(
            `environment/${environment?.id ?? ''}`,
        );
        expect(entityIdOf('connections[0:C].auth', piece)).toBe(
            `connection/${connection?.id ?? ''}`,
        );
    });

    it('names nothing for a path above every entity, or for one added there', () => {
        expect(entityIdOf('globals[0:g]', piece)).toBeUndefined();
        expect(entityIdOf('collections[+Nueva]', piece)).toBeUndefined();
        expect(entityIdOf('levels[0:Tienda]', piece)).toBeUndefined();
    });
});

describe('chainTo', () => {
    const tree = [nodeOf('settings'), nodeOf('collection/0', [nodeOf('collection/0/item/0')])];

    it('goes from the top of the outline down to the node, both ends in', () => {
        expect(chainTo(tree, 'collection/0/item/0').map(({ id }) => id)).toEqual([
            'collection/0',
            'collection/0/item/0',
        ]);
        expect(chainTo(tree, 'settings').map(({ id }) => id)).toEqual(['settings']);
    });

    it('is empty for a node the outline does not have', () => {
        expect(chainTo(tree, 'collection/1')).toEqual([]);
    });
});
