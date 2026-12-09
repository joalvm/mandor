import { type CollectionNode, createWorkspace } from '@mandor/schema';
import { describe, expect, it } from 'vitest';

import { EVERY_WORKSPACE, idAddress, nameAddress } from '../../../src/address/address.js';
import { UsageError } from '../../../src/cli/usage-error.js';

function request(path: string, name: string): CollectionNode {
    return { kind: 'item', path, name, itemKind: 'request', tags: [] };
}

const CREATE = request('orders/create', 'Create');
const PURGE = request('orders/admin/purge', 'Purge');
const ADMIN: CollectionNode = {
    kind: 'folder',
    path: 'orders/admin',
    name: 'Admin',
    children: [PURGE],
};
const ORDERS: CollectionNode = {
    kind: 'collection',
    path: 'orders',
    name: 'Orders',
    children: [CREATE, ADMIN],
};
const LEGACY: CollectionNode = { kind: 'collection', path: 'legacy', name: 'Orders', children: [] };
const BY_PATH = request('api/get-orders-id', 'GET /orders/{id}');
const API: CollectionNode = { kind: 'collection', path: 'api', name: 'API', children: [BY_PATH] };
const PAYMENTS = createWorkspace({ id: 'payments', name: 'Payments', kind: 'sync' });
const BILLING = createWorkspace({ id: 'billing', name: 'Billing', kind: 'sync' });
const PAYMENTS_EU = createWorkspace({ id: 'payments-eu', name: 'Payments/EU', kind: 'sync' });

describe('an address by names', () => {
    it('holds the workspace it names and reaches all of it when it names nothing more', () => {
        const address = nameAddress('Payments');

        expect([address.holds(PAYMENTS), address.holds(BILLING)]).toEqual([true, false]);
        expect(address.place([ORDERS], PAYMENTS)).toEqual([{ path: null, nodes: [ORDERS] }]);
    });

    it('walks the names down to a folder or a request', () => {
        expect(nameAddress('Payments/Orders/Admin').place([ORDERS], PAYMENTS)).toEqual([
            { path: 'orders/admin', nodes: [ADMIN] },
        ]);
        expect(nameAddress('Payments/Orders/Admin/Purge').place([ORDERS], PAYMENTS)).toEqual([
            { path: 'orders/admin/purge', nodes: [PURGE] },
        ]);
    });

    /** An import names a request by its method and path: the name is written as it is. */
    it('walks a name that holds a slash, as an imported "GET /orders/{id}" does', () => {
        expect(nameAddress('Payments/API/GET /orders/{id}').place([API], PAYMENTS)).toEqual([
            { path: 'api/get-orders-id', nodes: [BY_PATH] },
        ]);
    });

    /** "Payments/EU/Orders" goes through both: each workspace is walked from its own name on. */
    it('holds a workspace whose name holds a slash, and walks the rest from there', () => {
        const address = nameAddress('Payments/EU/Orders');

        expect([address.holds(PAYMENTS), address.holds(PAYMENTS_EU)]).toEqual([true, true]);
        expect(address.place([ORDERS], PAYMENTS)).toEqual([]);
        expect(address.place([ORDERS], PAYMENTS_EU)).toEqual([{ path: 'orders', nodes: [ORDERS] }]);
    });

    /** Two siblings may share a name; both are reached, and the run refuses to guess. */
    it('reaches every node that answers to the names, and none when a name is not there', () => {
        expect(
            nameAddress('Payments/Orders')
                .place([ORDERS, LEGACY], PAYMENTS)
                .map(({ path }) => path),
        ).toEqual(['orders', 'legacy']);
        expect(nameAddress('Payments/Orders/Refund').place([ORDERS], PAYMENTS)).toEqual([]);
    });

    /** A slash written twice or last goes through no name: the address reaches nothing. */
    it.each(['/Orders', 'Payments//Create', 'Payments/', 'Payments/Orders/'])(
        'reaches nothing with "%s"',
        (text) => {
            const address = nameAddress(text);
            const held = address.holds(PAYMENTS);

            expect(held ? address.place([ORDERS], PAYMENTS) : []).toEqual([]);
        },
    );

    it('refuses an empty address', () => {
        expect(() => nameAddress('')).toThrow(UsageError);
    });
});

describe('an address by ids', () => {
    it('holds the workspace by its id and reaches all of it with no path', () => {
        const address = idAddress('payments');

        expect([address.holds(PAYMENTS), address.holds(BILLING)]).toEqual([true, false]);
        expect(address.place([ORDERS], PAYMENTS)).toEqual([{ path: null, nodes: [ORDERS] }]);
    });

    it('reaches the node with the path, at any depth', () => {
        expect(idAddress('payments/orders/admin/purge').place([ORDERS], PAYMENTS)).toEqual([
            { path: 'orders/admin/purge', nodes: [PURGE] },
        ]);
    });

    /** A path the tree does not show still names a place: the run tells what is there. */
    it('reaches a path the tree does not show, with nothing under it', () => {
        expect(idAddress('payments/orders/gone').place([ORDERS], PAYMENTS)).toEqual([
            { path: 'orders/gone', nodes: [] },
        ]);
    });

    it.each(['', '/orders'])('refuses "%s"', (text) => {
        expect(() => idAddress(text)).toThrow(UsageError);
    });
});

describe('no address', () => {
    it('holds every workspace, whole', () => {
        expect(EVERY_WORKSPACE.holds(BILLING)).toBe(true);
        expect(EVERY_WORKSPACE.place([ORDERS], BILLING)).toEqual([{ path: null, nodes: [ORDERS] }]);
    });
});
