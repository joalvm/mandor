import { describe, expect, it } from 'vitest';

import { importPlan } from '../../src/plan/import-plan.js';
import type { ExistingResource } from '../../src/resource/existing-resource.js';
import type { ImportResource } from '../../src/resource/import-resource.js';

const origin = { kind: 'openapi', sourceId: 'shop' } as const;

function request(route: string, key: string | undefined, name = route): ImportResource {
    return {
        place: 'item',
        itemKind: 'request',
        route,
        name,
        fields: {},
        origin: { ...origin, fingerprint: 'written', ...(key === undefined ? {} : { key }) },
        degradations: [],
    };
}

function held(
    route: string,
    key: string | undefined,
    fields: Partial<ExistingResource> = {},
): ExistingResource {
    return {
        place: 'item',
        route,
        name: route,
        origin: { ...origin, fingerprint: 'written', ...(key === undefined ? {} : { key }) },
        fingerprint: 'written',
        ...fields,
    };
}

function told(resources: ImportResource[], existing: ExistingResource[]): string[] {
    return importPlan(resources, existing, () => 'minted').entries.map(
        ({ class: kind, route, resource }) =>
            `${kind}:${route}${resource === null ? '' : `>${resource.route}`}`,
    );
}

describe('finding an item again by what its source calls it', () => {
    it('updates the item when the summary changed and the route the name makes did not match', () => {
        expect(
            told(
                [request('shop/list-all', 'listOrders')],
                [held('shop/list-orders', 'listOrders')],
            ),
        ).toEqual(['update:shop/list-orders>shop/list-orders']);
    });

    it('writes the new name over the item it found, on the route that item has', () => {
        const plan = importPlan(
            [request('shop/list-all', 'listOrders', 'List all')],
            [held('shop/list-orders', 'listOrders')],
            () => 'minted',
        );

        expect(plan.entries).toHaveLength(1);
        expect(plan.entries[0]).toMatchObject({
            class: 'update',
            route: 'shop/list-orders',
            name: 'List all',
            selected: true,
        });
    });

    it('follows an item a person renamed to the route it has now', () => {
        expect(
            told([request('shop/list-orders', 'listOrders')], [held('shop/mine', 'listOrders')]),
        ).toEqual(['update:shop/mine>shop/mine']);
    });

    it('follows an item a person moved to another folder, and adds nothing', () => {
        expect(
            told(
                [request('shop/orders/list', 'listOrders')],
                [held('shop/archive/list', 'listOrders')],
            ),
        ).toEqual(['update:shop/archive/list>shop/archive/list']);
    });

    it('starts an edited item out of the import, found by its key as found by its route', () => {
        const plan = importPlan(
            [request('shop/new', 'k')],
            [held('shop/old', 'k', { fingerprint: 'edited' })],
            () => 'minted',
        );

        expect(plan.entries).toMatchObject([
            { class: 'update', route: 'shop/old', selected: false },
        ]);
    });

    it('finds an item with no key by its route, as before, and plans the rest as it did', () => {
        expect(told([request('shop/a', 'k')], [held('shop/a', undefined)])).toEqual([
            'update:shop/a>shop/a',
        ]);
        expect(told([request('shop/b', 'k')], [held('shop/a', undefined)])).toEqual([
            'add:shop/b>shop/b',
            'removal:shop/a',
        ]);
    });

    it('ignores a resource that names nothing, and an item that names nothing', () => {
        expect(told([request('shop/b', undefined)], [held('shop/a', 'k')])).toEqual([
            'add:shop/b>shop/b',
            'removal:shop/a',
        ]);
        expect(told([request('shop/b', '   ')], [held('shop/a', '   ')])).toEqual([
            'add:shop/b>shop/b',
            'removal:shop/a',
        ]);
    });

    it('keeps two different documents apart even when they name an operation alike', () => {
        const other = { ...held('shop/theirs', 'listOrders') };

        other.origin = { kind: 'openapi', sourceId: 'billing', key: 'listOrders' };

        expect(told([request('shop/mine', 'listOrders')], [other])).toEqual([
            'add:shop/mine>shop/mine',
        ]);
    });

    it('keeps another kind of source apart, and what no import wrote', () => {
        const postman = {
            ...held('shop/theirs', 'k'),
            origin: { kind: 'postman', sourceId: 'shop', key: 'k' } as const,
        };
        const person: ExistingResource = { place: 'item', route: 'shop/person', name: 'p' };

        expect(told([request('shop/mine', 'k')], [postman, person])).toEqual([
            'add:shop/mine>shop/mine',
        ]);
    });

    it('takes the item on the route it brought when two items share the key', () => {
        const copies = [held('shop/a-copy', 'k'), held('shop/z', 'k')];

        expect(told([request('shop/z', 'k')], copies)).toEqual([
            'update:shop/z>shop/z',
            'removal:shop/a-copy',
        ]);
    });

    it('takes the first by route when no item shares the route it brought', () => {
        const copies = [held('shop/z', 'k'), held('shop/b', 'k')];

        expect(told([request('shop/new', 'k')], copies)).toEqual([
            'update:shop/b>shop/b',
            'removal:shop/z',
        ]);
    });

    it('answers each item to one resource when a document repeats a name', () => {
        const twice = [request('shop/one', 'k'), request('shop/two', 'k')];

        expect(told(twice, [held('shop/old', 'k')])).toEqual([
            'update:shop/old>shop/old',
            'add:shop/two>shop/two',
        ]);
        expect(told(twice, [held('shop/one', 'k'), held('shop/two', 'k')])).toEqual([
            'update:shop/one>shop/one',
            'update:shop/two>shop/two',
        ]);
    });

    it('never writes two resources to one route', () => {
        const plan = told(
            [request('shop/a', 'ka'), request('shop/b', 'kb')],
            [held('shop/b', 'ka'), held('shop/x', 'kb')],
        );

        expect(plan).toEqual(['update:shop/b>shop/b', 'update:shop/x>shop/x']);
    });

    it('sends a resource back to its own route when the item it found sits where another one lands', () => {
        const plan = told(
            [request('shop/a', 'ka'), request('shop/x', undefined)],
            [held('shop/x', 'ka')],
        );

        expect(plan).toEqual(['add:shop/a>shop/a', 'update:shop/x>shop/x']);
    });
});
