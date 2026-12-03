import { type CollectionNode, createWorkspace } from '@mandor/schema';
import { describe, expect, it } from 'vitest';

import type { AddressTarget } from '../../../src/address/address-targets.js';
import { listingOf } from '../../../src/list/listing.js';

const CREATE: CollectionNode = {
    kind: 'item',
    path: 'orders/create',
    name: 'Create',
    itemKind: 'request',
    mark: 'POST',
    tags: ['smoke', 'orders'],
};
const NOTE: CollectionNode = {
    kind: 'item',
    path: 'orders/note',
    name: 'Note',
    itemKind: 'doc',
    tags: [],
};
const ORDERS: CollectionNode = {
    kind: 'collection',
    path: 'orders',
    name: 'Orders',
    children: [CREATE, NOTE],
};

function target(
    origin: string,
    kind: 'sync' | 'async',
    nodes: CollectionNode[] | null,
): AddressTarget {
    const workspace = createWorkspace({ id: `${origin}-${kind}`.toLowerCase(), name: kind, kind });

    return {
        found: { repo: { origin, id: origin, root: origin, commits: true }, workspace },
        places: nodes === null ? [] : [{ path: null, nodes }],
        warnings: [],
    };
}

describe('the listing of what an address reaches', () => {
    it('groups the workspaces by origin, each with its app, the ids "mandor run --id" takes and the tags of each request', () => {
        const listing = listingOf([
            target('Local', 'sync', [ORDERS]),
            target('Local', 'async', []),
        ]);

        expect(listing).toEqual([
            {
                origin: 'Local',
                workspaces: [
                    {
                        id: 'local-sync',
                        name: 'sync',
                        app: 'request',
                        collections: [
                            {
                                id: 'local-sync/orders',
                                name: 'Orders',
                                kind: 'collection',
                                children: [
                                    {
                                        id: 'local-sync/orders/create',
                                        name: 'Create',
                                        kind: 'item',
                                        itemKind: 'request',
                                        mark: 'POST',
                                        tags: ['smoke', 'orders'],
                                    },
                                    {
                                        id: 'local-sync/orders/note',
                                        name: 'Note',
                                        kind: 'item',
                                        itemKind: 'doc',
                                    },
                                ],
                            },
                        ],
                    },
                    { id: 'local-async', name: 'async', app: 'realtime', collections: [] },
                ],
            },
        ]);
    });

    it('leaves out a workspace the address reaches nothing in, and an origin left empty', () => {
        expect(listingOf([target('Work', 'sync', null)])).toEqual([]);
    });
});
