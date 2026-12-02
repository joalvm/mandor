import { describe, expect, it } from 'vitest';

import type { CollectionNode } from '@mandor/schema';

import { runTargets, underTarget } from '../../src/collection/run-targets.js';

function item(path: string, name: string, itemKind = 'request'): CollectionNode {
    return { kind: 'item', path, name, itemKind, tags: [] };
}

const TREE: CollectionNode[] = [
    {
        kind: 'collection',
        path: 'orders',
        name: 'Orders',
        children: [
            item('orders/create', 'Create'),
            {
                kind: 'folder',
                path: 'orders/admin',
                name: 'Admin',
                children: [
                    item('orders/admin/purge', 'Purge'),
                    item('orders/admin/notes', 'Notes', 'note'),
                ],
            },
        ],
    },
    {
        kind: 'collection',
        path: 'orders-old',
        name: 'Old orders',
        children: [item('orders-old/list', 'List')],
    },
];

describe('the requests a run is pointed at', () => {
    it('are those under the target, in the order of the tree, with the names above them', () => {
        expect(runTargets(TREE, 'orders')).toEqual({
            found: true,
            targets: [
                { id: 'orders/create', name: 'Create', trail: ['Orders', 'Create'] },
                { id: 'orders/admin/purge', name: 'Purge', trail: ['Orders', 'Admin', 'Purge'] },
            ],
        });
    });

    it('are the target itself when it is a request', () => {
        expect(runTargets(TREE, 'orders/admin/purge').targets.map(({ id }) => id)).toEqual([
            'orders/admin/purge',
        ]);
    });

    it('are none, though found, under a target that holds no request', () => {
        expect(runTargets(TREE, 'orders/admin/notes')).toEqual({ found: true, targets: [] });
    });

    it('are none, and the target not found, when the tree does not hold it', () => {
        expect(runTargets(TREE, 'orders/gone')).toEqual({ found: false, targets: [] });
    });
});

describe('a path under a target', () => {
    it('is the target or below it, never a sibling that starts the same', () => {
        expect(underTarget('orders', 'orders')).toBe(true);
        expect(underTarget('orders/list', 'orders')).toBe(true);
        expect(underTarget('orders-old/list', 'orders')).toBe(false);
    });
});
