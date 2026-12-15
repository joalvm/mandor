import type { CollectionItem } from '@mandor/schema';
import { describe, expect, it } from 'vitest';

import type { WorkspaceData } from '../../src/workspace/workspace-data.js';
import { workspaceOutline } from '../../src/workspace/workspace-outline.js';

function dataWith(items: CollectionItem[]): WorkspaceData {
    return {
        name: 'Pasarela',
        connections: [],
        environments: [],
        globals: [],
        docs: [],
        collections: [
            { name: 'Tienda', settings: { variables: [], headers: [] }, folders: [], items },
        ],
    };
}

function reasonsOf(items: CollectionItem[]): (string | undefined)[] {
    const [collection] = workspaceOutline(dataWith(items), {});

    return collection?.children.map((node) => node.reason) ?? [];
}

describe('an item the app cannot open as it is saved', () => {
    it('does not leave when its body is not one of its kind, said by why', () => {
        const broken = { kind: 'request', name: 'roto', tags: [], body: { method: 7 } };
        const sound = { kind: 'request', name: 'listar', tags: [], body: { url: '/pedidos' } };

        expect(reasonsOf([broken, sound])).toEqual(['itemUnreadable', undefined]);
    });

    it('does not leave when no app opens its kind', () => {
        expect(reasonsOf([{ kind: 'note', name: 'raro', tags: [], body: {} }])).toEqual([
            'itemUnreadable',
        ]);
    });

    it('keeps the reason of the format first, when the format has no place for its kind', () => {
        const [collection] = workspaceOutline(
            dataWith([{ kind: 'message', name: 'avisar', tags: [], body: { payload: 3 } }]),
            { message: 'messagesNotHttp' },
        );

        expect(collection?.children[0]?.reason).toBe('messagesNotHttp');
    });
});
